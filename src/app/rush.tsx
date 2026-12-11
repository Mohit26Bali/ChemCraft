// Screen 14: Reaction Rush (timed product identification).
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { db } from "../engine/db";
import { buildQuestion, createDeck, RUSH_SECONDS, rushPool, scoreAnswer, type RushQuestion } from "../game/rush";
import { actions, useGame } from "../game/store";
import { Badge, Body, Button, Chip, GlassCard, Muted, ProgressBar, Screen } from "../ui/components";
import { haptic } from "../ui/haptics";
import { colors } from "../ui/theme";

type Phase = "ready" | "playing" | "done";
const nm = (id: string) => db.compounds.get(id)?.name ?? db.reagents.get(id)?.name ?? db.conditions.get(id)?.name ?? id;

export default function Rush() {
  const g = useGame();
  const pool = useMemo(() => rushPool(g.difficulty), [g.difficulty]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [q, setQ] = useState<RushQuestion | null>(null);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(RUSH_SECONDS);
  const [feedback, setFeedback] = useState<{ id: string; ok: boolean } | null>(null);
  const [summary, setSummary] = useState<{ xp: number; correct: number; wrong: number; best: boolean } | null>(null);
  const deck = useRef<ReturnType<typeof createDeck> | null>(null);
  const seed = useRef(1);
  const askedAt = useRef(0);
  const scoreRef = useRef(0);
  const correctIds = useRef<string[]>([]);
  const wrong = useRef(0);
  const endAt = useRef(0);
  const lock = useRef(false);

  const nextQuestion = () => {
    const r = deck.current!.next();
    seed.current += 1;
    setQ(buildQuestion(r, seed.current * 7919 + r.id.length));
    askedAt.current = Date.now();
    setFeedback(null);
    lock.current = false;
  };

  const start = () => {
    deck.current = createDeck(pool, Date.now() % 100000);
    seed.current = Date.now() % 1000;
    scoreRef.current = 0;
    correctIds.current = [];
    wrong.current = 0;
    setScore(0);
    setLeft(RUSH_SECONDS);
    setSummary(null);
    endAt.current = Date.now() + RUSH_SECONDS * 1000;
    setPhase("playing");
    nextQuestion();
  };

  const finish = () => {
    setPhase("done");
    const best = scoreRef.current > g.rushHighScore;
    const xp = actions.recordRush(scoreRef.current, correctIds.current);
    setSummary({ xp, correct: correctIds.current.length, wrong: wrong.current, best });
  };

  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining <= 0) {
        clearInterval(t);
        finish();
      }
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const answer = (id: string) => {
    if (!q || lock.current || phase !== "playing") return;
    lock.current = true;
    const ok = id === q.answer;
    const pts = scoreAnswer(ok, Date.now() - askedAt.current);
    scoreRef.current += pts;
    setScore(scoreRef.current);
    if (ok) correctIds.current.push(q.reactionId);
    else wrong.current += 1;
    haptic(ok ? "success" : "error");
    setFeedback({ id, ok });
    setTimeout(() => {
      if (Date.now() < endAt.current) nextQuestion();
    }, ok ? 450 : 900);
  };

  if (phase === "ready" || phase === "done") {
    return (
      <Screen title="Reaction Rush" subtitle="Name the main product before time runs out" back>
        <GlassCard accent={colors.red}>
          <Body>
            {RUSH_SECONDS} seconds. Correct: +10 (+5 if under 4 s). Wrong: −5. Questions never repeat until every reaction has appeared once. Drawn from verified reactions at your difficulty ({pool.length} reactions).
          </Body>
          <Muted style={{ marginTop: 6 }}>High score: {g.rushHighScore}</Muted>
        </GlassCard>
        {summary ? (
          <GlassCard accent={colors.green}>
            <Text style={{ color: colors.green, fontSize: 22, fontWeight: "900" }}>Score {score}</Text>
            <Muted>{summary.correct} correct · {summary.wrong} wrong</Muted>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              <Badge label={summary.xp > 0 ? `+${summary.xp} XP (new reactions mastered)` : "No new XP: already mastered"} color={colors.cyan} />
              {summary.best ? <Badge label="New high score!" color={colors.amber} /> : null}
            </View>
          </GlassCard>
        ) : null}
        <Button label={phase === "done" ? "Play again" : "Start"} icon="timer" onPress={start} disabled={pool.length < 4} />
      </Screen>
    );
  }

  return (
    <Screen title={`Score ${score}`} subtitle={`${left}s left`}>
      <ProgressBar value={left / RUSH_SECONDS} color={left <= 10 ? colors.red : colors.cyan} />
      {q ? (
        <>
          <GlassCard accent={colors.cyan}>
            <Muted>Starting compound</Muted>
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{nm(q.substrate)}</Text>
            {q.reagents.length > 0 ? <Body>+ {q.reagents.map(nm).join(" + ")}</Body> : null}
            {q.conditions.length > 0 ? <Muted>{q.conditions.map(nm).join(" · ")}</Muted> : null}
          </GlassCard>
          <Text style={{ color: colors.muted, fontWeight: "700" }}>What is the main product?</Text>
          <View style={{ gap: 10 }}>
            {q.options.map((o) => (
              <Chip key={o} label={nm(o)} selected={feedback?.id === o || (!!feedback && !feedback.ok && o === q.answer)} color={o === q.answer && feedback ? colors.green : feedback?.id === o ? colors.red : colors.cyan} onPress={() => answer(o)} />
            ))}
          </View>
          {feedback ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name={feedback.ok ? "checkmark-circle" : "close-circle"} size={20} color={feedback.ok ? colors.green : colors.red} />
              <Text style={{ color: feedback.ok ? colors.green : colors.red }}>{feedback.ok ? "Correct" : `Answer: ${nm(q.answer)}`}</Text>
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
