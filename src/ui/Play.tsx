import { Component, type CSSProperties, type ReactNode } from "react";
import { LEVEL_INFO } from "../content/Library.ts";
import type { LevelId } from "../core/types.ts";
import { BuildExercise, ChoiceExercise, ClozeExercise, IntroExercise, MatchExercise, TypingExercise, type Exercise } from "../engine/Exercise.ts";
import type { Answered, PracticeSession, SessionSummary } from "../engine/PracticeSession.ts";
import type { CommitResult } from "../services/AppStore.ts";
import { AvestanScript } from "../core/Script.ts";
import { BadgeBook } from "../engine/Badges.ts";
import { Fa } from "../core/Fa.ts";
import { Icon, Mix, Ring, Speak, Text, router, store } from "./kit.tsx";

interface ViewProps<E extends Exercise> { ex: E; locked: boolean; picked?: unknown; onAnswer(a: unknown): void }

class IntroView extends Component<{ ex: IntroExercise; onNext(): void }> {
  render(): ReactNode {
    const { ex, onNext } = this.props;
    return (
      <div className="stack">
        <p className="instruction">{ex.letter ? "نویسهٔ تازه" : "واژهٔ تازه"}</p>
        <div className="card intro">
          <Text face="script" text={ex.av} fromTr big />
          <Text face="tr" text={ex.av} big />
          <Speak text={ex.av} letter={ex.letter} />
          <p className="meaning"><Mix text={ex.fa} /></p>
          {ex.hint && <p className="hint">{ex.hint}</p>}
        </div>
        <button className="btn primary" onClick={onNext}>فهمیدم</button>
      </div>
    );
  }
}

class ChoiceView extends Component<ViewProps<ChoiceExercise>> {
  private word() { return store.lib.word(this.props.ex.refs[0]!.id); }
  render(): ReactNode {
    const { ex, locked, picked, onAnswer } = this.props;
    return (
      <div className="stack">
        <p className="instruction"><Mix text={ex.instruction} /></p>
        <div className="card prompt"><Text face={ex.promptFace} text={ex.prompt} big />{ex.show && <Text face="tr" text={ex.show} />}{ex.promptFace !== "fa" && this.word() && <Speak text={this.word()!.av} letter={this.word()!.letter} />}</div>
        <div className={"opts " + (ex.optionFace === "fa" ? "list" : "grid")}>
          {ex.options.map((o) => {
            const st = locked ? (o.id === ex.answerId ? " right" : o.id === picked ? " miss" : " dim") : "";
            return <button key={o.id} disabled={locked} className={"opt" + st} onClick={() => onAnswer(o.id)}><Text face={ex.optionFace} text={o.text} big={ex.optionFace !== "fa"} /></button>;
          })}
        </div>
      </div>
    );
  }
}

class ClozeView extends Component<ViewProps<ClozeExercise>> {
  render(): ReactNode {
    const { ex, locked, picked, onAnswer } = this.props;
    return (
      <div className="stack">
        <p className="instruction">پایانهٔ «{ex.label}» برای «{ex.gloss}» را کامل کنید</p>
        <div className="card prompt"><span className="tr big" dir="ltr">{ex.base}<span className="blank">{locked ? ex.answer : "\u2009\u2009\u2009"}</span></span></div>
        <div className="opts grid">
          {ex.options.map((o) => <button key={o} disabled={locked} className={"opt" + (locked ? (o === ex.answer ? " right" : o === picked ? " miss" : " dim") : "")} onClick={() => onAnswer(o)}><span className="tr big" dir="ltr">-{o}</span></button>)}
        </div>
      </div>
    );
  }
}

class MatchView extends Component<ViewProps<MatchExercise>, { left: string | null; done: string[]; missed: string[]; shake: string | null }> {
  state = { left: null as string | null, done: [] as string[], missed: [] as string[], shake: null as string | null };
  private pickRight(id: string): void {
    const { left, done, missed } = this.state;
    if (!left) return;
    if (left === id) {
      const nd = [...done, id];
      this.setState({ left: null, done: nd });
      store.fx.correct();
      if (nd.length === this.props.ex.pairs.length) window.setTimeout(() => this.props.onAnswer({ missedIds: missed }), 350);
    } else {
      store.fx.wrong();
      this.setState({ left: null, missed: missed.includes(left) ? missed : [...missed, left], shake: id });
      window.setTimeout(() => this.setState({ shake: null }), 400);
    }
  }
  render(): ReactNode {
    const { ex } = this.props, { left, done, shake } = this.state;
    const by = new Map(ex.pairs.map((p) => [p.id, p]));
    return (
      <div className="stack">
        <p className="instruction">هر نویسه یا واژه را به معنی‌اش وصل کنید</p>
        <div className="match" style={{ "--rows": ex.pairs.length } as CSSProperties}>
          <div className="col">{ex.leftOrder.map((id) => <button key={id} disabled={done.includes(id)} className={"opt" + (left === id ? " sel" : "") + (done.includes(id) ? " gone" : "")} onClick={() => this.setState({ left: id })}><Text face="script" text={by.get(id)!.av} fromTr big /></button>)}</div>
          <div className="col">{ex.rightOrder.map((id) => <button key={id} disabled={done.includes(id)} className={"opt" + (done.includes(id) ? " gone" : "") + (shake === id ? " shake" : "")} onClick={() => this.pickRight(id)}><Text face={ex.letters ? "tr" : "fa"} text={by.get(id)!.fa} /></button>)}</div>
        </div>
      </div>
    );
  }
}

const KEYS = ["ā", "å", "ą", "ə", "ē", "ō", "ī", "ū", "θ", "δ", "γ", "β", "ŋ", "š", "ž", "ṇ", "x\u0301", "x\u1D5B", "\u0161\u0301", "\u1E63\u030C"];
class TypeView extends Component<ViewProps<TypingExercise>, { v: string }> {
  state = { v: "" };
  private add(c: string): void { store.fx.tap(); this.setState({ v: this.state.v + c }); }
  render(): ReactNode {
    const { ex, locked, onAnswer } = this.props;
    return (
      <div className="stack">
        <p className="instruction"><Mix text={ex.instruction} /></p>
        <div className="card prompt"><Text face="script" text={ex.prompt} big /><p className="hint"><Mix text={ex.fa} /></p></div>
        <input className="field" dir="ltr" value={this.state.v} readOnly={locked} placeholder={ex.firstLetter ? ex.answer.slice(0, 1) + "…" : "…"} autoCapitalize="off" autoCorrect="off" spellCheck={false} lang="en" enterKeyHint="done"
          onChange={(e) => this.setState({ v: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && this.state.v.trim()) onAnswer(this.state.v); }} />
        <div className="keys" dir="ltr">{KEYS.map((k) => <button key={k} type="button" className="key" disabled={locked} onClick={() => this.add(k.normalize("NFC"))}>{k.normalize("NFC")}</button>)}<button type="button" className="key wide" disabled={locked} onClick={() => this.setState({ v: this.state.v.slice(0, -1) })}>⌫</button></div>
        <button className="btn primary" disabled={locked || !this.state.v.trim()} onClick={() => onAnswer(this.state.v)}>بررسی</button>
      </div>
    );
  }
}

class BuildView extends Component<ViewProps<BuildExercise>, { picked: string[] }> {
  state = { picked: [] as string[] };
  render(): ReactNode {
    const { ex, locked, onAnswer } = this.props;
    const tiles = new Map(ex.tiles.map((t) => [t.id, t]));
    const left = ex.tiles.filter((t) => !this.state.picked.includes(t.id));
    const tile = (id: string, inRow: boolean): ReactNode => {
      const t = tiles.get(id)!;
      return <button key={id} disabled={locked} className="tile" onClick={() => this.setState({ picked: inRow ? this.state.picked.filter((x) => x !== id) : [...this.state.picked, id] })}><span className="av" dir="rtl">{AvestanScript.toScript(t.text)}</span><span className="tr small" dir="ltr">{t.text}</span></button>;
    };
    return (
      <div className="stack">
        <p className="instruction">جمله را بسازید</p>
        <div className="card prompt"><p className="meaning"><Mix text={ex.prompt} /></p></div>
        <div className="row-tiles answer" dir="rtl">{this.state.picked.length === 0 ? <span className="hint">واژه‌ها را به ترتیب بزنید</span> : this.state.picked.map((id) => tile(id, true))}</div>
        <div className="row-tiles bank" dir="rtl">{left.map((t) => tile(t.id, false))}</div>
        <button className="btn primary" disabled={locked || this.state.picked.length === 0} onClick={() => onAnswer(this.state.picked.map((id) => tiles.get(id)!.text))}>بررسی</button>
      </div>
    );
  }
}

interface PlayState { session: PracticeSession | null; answered: Answered | null; picked: unknown; result: (CommitResult & { sum: SessionSummary }) | null; tick: number }

/** Runs one session at /play/lesson/:id, /play/review or /play/gate/:level. */
export class Play extends Component<{ spec: string[] }, PlayState> {
  state: PlayState = { session: null, answered: null, picked: undefined, result: null, tick: 0 };
  componentDidMount(): void {
    const [mode, id] = this.props.spec;
    const spec = mode === "lesson" && id ? { mode: "lesson" as const, lessonId: id } : mode === "gate" && id ? { mode: "gate" as const, level: id as LevelId } : { mode: "review" as const };
    if (!store.canStart(spec)) { router.go("/", true); return; }
    this.setState({ session: store.createSession(spec) });
  }
  private answer = (a: unknown): void => {
    const s = this.state.session;
    if (!s || this.state.answered) return;
    const r = s.submit(a);
    const v = r.outcome.verdict;
    if (v === "correct") store.fx.correct(); else if (v === "near") store.fx.near(); else store.fx.wrong();
    this.setState({ answered: r, picked: a });
  };
  private next = (): void => {
    const s = this.state.session;
    if (!s) return;
    if (s.current?.kind === "intro") { store.fx.tap(); s.advance(); }
    else s.advance();
    if (s.finished) {
      const sum = s.summary();
      const res = store.commit(sum);
      store.fx.complete();
      this.setState({ answered: null, picked: undefined, result: { ...res, sum } });
    } else this.setState({ answered: null, picked: undefined, tick: this.state.tick + 1 });
  };
  private exercise(ex: Exercise): ReactNode {
    const locked = !!this.state.answered, picked = this.state.picked;
    const key = ex.id;
    if (ex instanceof IntroExercise) return <IntroView key={key} ex={ex} onNext={this.next} />;
    if (ex instanceof ChoiceExercise) return <ChoiceView key={key} ex={ex} locked={locked} picked={picked} onAnswer={this.answer} />;
    if (ex instanceof ClozeExercise) return <ClozeView key={key} ex={ex} locked={locked} picked={picked} onAnswer={this.answer} />;
    if (ex instanceof MatchExercise) return <MatchView key={key} ex={ex} locked={locked} onAnswer={this.answer} />;
    if (ex instanceof TypingExercise) return <TypeView key={key} ex={ex} locked={locked} onAnswer={this.answer} />;
    if (ex instanceof BuildExercise) return <BuildView key={key} ex={ex} locked={locked} onAnswer={this.answer} />;
    return null;
  }
  /** What to read aloud after an answer: the word, sentence or inflected form just practised. */
  private speakText(ex: Exercise): string | null {
    const r = ex.refs[0];
    if (!r) return null;
    if (ex instanceof ClozeExercise) return ex.form;
    if (r.kind === "word") return store.lib.word(r.id)?.av ?? null;
    if (r.kind === "sentence") return store.lib.sentence(r.id)?.av ?? null;
    return null;
  }
  private feedback(): ReactNode {
    const a = this.state.answered;
    if (!a) return null;
    const v = a.outcome.verdict;
    const ex = a.exercise;
    const shown = ex instanceof ChoiceExercise ? <Text face={ex.optionFace} text={a.outcome.correct} /> : ex instanceof TypingExercise ? <span><Text face="script" text={ex.prompt} /> <Text face="tr" text={ex.answer} /></span> : ex instanceof BuildExercise ? <span className="tr" dir="ltr">{a.outcome.correct}</span> : ex instanceof ClozeExercise ? <span className="tr big" dir="ltr">{a.outcome.correct}</span> : <span className="pre">{a.outcome.correct}</span>;
    return (
      <div className={"sheet " + v} role="status">
        <div className="sheet-in">
          <div className="sheet-head"><Icon name={v === "wrong" ? "close" : "check"} /><b>{v === "correct" ? "درست!" : v === "near" ? "تقریباً درست" : "درست نبود"}</b>{this.speakText(ex) && <Speak small text={this.speakText(ex)!} />}{a.xp > 0 && <span className="chip num" dir="ltr">+{Fa.n(a.xp)}</span>}{a.combo >= 3 && <span className="chip">{Fa.n(a.combo)} پیاپی</span>}</div>
          {v !== "correct" && <div className="sheet-body"><span className="hint">پاسخ درست</span>{shown}</div>}
          {a.outcome.notes.map((n, i) => <p key={i} className="hint">{n}</p>)}
          <button className="btn primary" autoFocus onClick={this.next}>ادامه</button>
        </div>
      </div>
    );
  }
  private summary(): ReactNode {
    const r = this.state.result!, sum = r.sum;
    const msg = !r.passed ? (sum.mode === "gate" ? "برای گذر از آزمون ۸۰٪ لازم است. دوباره تلاش کنید." : "برای باز شدن درس بعد دست‌کم یک ستاره لازم است.") : sum.mode === "gate" ? "آزمون را گذراندید و سطح بعد باز شد." : "کارتان عالی بود.";
    return (
      <div className="screen center">
        <h1 className="title">{r.passed ? "پایان درس" : "یک بار دیگر"}</h1>
        <div className="stars">{[1, 2, 3].map((i) => <span key={i} className={i <= sum.stars ? "on" : ""}><Icon name="star" size={42} fill={i <= sum.stars} /></span>)}</div>
        <p className="meaning">{msg}</p>
        <div className="stats3">
          <div><b className="num">{Fa.pct(sum.accuracy)}</b><span>دقت</span></div>
          <div><b className="num" dir="ltr">+{Fa.n(r.xp)}</b><span>امتیاز{r.repeatFactor < 1 ? " (تکراری)" : ""}</span></div>
          <div><b className="num">{Fa.n(sum.bestCombo)}</b><span>بهترین پیاپی</span></div>
        </div>
        {r.leveledUp && <p className="notice">به پایهٔ {Fa.n(r.levelAfter.level)} رسیدید: {r.levelAfter.title}</p>}
        {r.goalReached && <p className="notice">به هدف امروز رسیدید.</p>}
        {r.earnedFreeze && <p className="notice">یک روز آسوده برای زنجیره‌تان گرفتید.</p>}
        {r.unlocked && <p className="notice">سطح {LEVEL_INFO[r.unlocked].title} باز شد.</p>}
        {r.newBadges.map((id) => <p key={id} className="notice">نشان تازه: {BadgeBook.byId(id)?.title}</p>)}
        <button className="btn primary" onClick={() => router.go("/", true)}>بازگشت به مسیر</button>
      </div>
    );
  }
  render(): ReactNode {
    if (this.state.result) return this.summary();
    const s = this.state.session;
    if (!s || !s.current) return <div className="screen center"><div className="spinner" /></div>;
    return (
      <div className="screen play">
        <div className="play-top">
          <button className="icon-btn" aria-label="خروج" onClick={() => router.back("/")}><Icon name="close" /></button>
          <div className="bar"><i style={{ width: `${Math.round(s.progress * 100)}%` }} /></div>
          <Ring size={34} stroke={3} progress={s.xpNow / 40}><span className="num tiny">{Fa.n(s.xpNow)}</span></Ring>
        </div>
        <h2 className="play-title"><Mix text={s.title} /></h2>
        {this.exercise(s.current)}
        {this.feedback()}
      </div>
    );
  }
}
