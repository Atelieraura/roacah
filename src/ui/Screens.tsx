import { type ReactNode } from "react";
import { ALPHABET } from "../content/alphabet.ts";
import { LEVEL_INFO } from "../content/Library.ts";
import { Fa } from "../core/Fa.ts";
import { LEVELS, type LevelId, type Note } from "../core/types.ts";
import { BadgeBook } from "../engine/Badges.ts";
import { DAILY_GOALS } from "../engine/Rewards.ts";
import { AvestanScript } from "../core/Script.ts";
import { PronunciationGuide } from "../speech/Phonology.ts";
import { Hud, Icon, Logo, Mix, Ring, Speak, Text, View, install, router, store } from "./kit.tsx";

function NoteBlock({ note }: { note: Note }): ReactNode {
  return (
    <section className="card note">
      <h3><Mix text={note.title} /></h3>
      {note.paragraphs.map((p, i) => <p key={i}><Mix text={p} /></p>)}
      {note.table && (
        <div className="scroll"><table><thead><tr>{note.table.head.map((h) => <th key={h}><Mix text={h} /></th>)}</tr></thead>
          <tbody>{note.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Mix text={c} /></td>)}</tr>)}</tbody></table></div>
      )}
    </section>
  );
}

export class Welcome extends View<object, { goal: number }> {
  state = { goal: 80 };
  render(): ReactNode {
    return (
      <div className="screen center welcome">
        <Logo size={92} />
        <h1 className="display">Raocah</h1>
        <p className="lead">زبان اوستایی را از خط تا متن‌خوانی بیاموزید. بر پایهٔ فارسی، با مرور فاصله‌دار و دشواری سازگار.</p>
        <div className="goals" role="radiogroup" aria-label="هدف روزانه">
          {DAILY_GOALS.map((g) => (
            <button key={g.xp} role="radio" aria-checked={this.state.goal === g.xp} className={"goal" + (this.state.goal === g.xp ? " on" : "")} onClick={() => this.setState({ goal: g.xp })}>
              <b>{g.name}</b><span>{g.note}</span>
            </button>
          ))}
        </div>
        <button className="btn primary" onClick={() => { store.completeOnboarding(this.state.goal); router.go("/", true); }}>شروع یادگیری</button>
        {install.ios && !install.standalone && <p className="hint">برای نصب روی آیفون: دکمهٔ اشتراک‌گذاری را بزنید و «افزودن به صفحهٔ اصلی» را انتخاب کنید.</p>}
      </div>
    );
  }
}

export class Path extends View {
  render(): ReactNode {
    const s = this.s, next = s.nextLesson, due = s.dueCount;
    return (
      <div className="screen">
        <Hud />
        {next && (
          <button className="card hero" onClick={() => router.go(`/play/lesson/${next.id}`)}>
            <span className="eyebrow"><Mix text={`درس بعدی · ${LEVEL_INFO[next.level].cefr}`} /></span>
            <b className="hero-title"><Mix text={next.title} /></b>
            <span className="hint"><Mix text={next.goal} /></span>
            <span className="btn primary small">ادامه</span>
          </button>
        )}
        {due > 0 && s.seenWords.length >= 4 && (
          <button className="card slim" onClick={() => router.go("/play/review")}>
            <Icon name="practice" /><span className="grow"><b>{Fa.n(due)} مورد برای مرور</b><span className="hint">پیش از فراموشی دوباره ببینید</span></span>
          </button>
        )}
        {LEVELS.map((lv) => this.level(lv))}
      </div>
    );
  }
  private level(lv: LevelId): ReactNode {
    const s = this.s, p = s.levelProgress(lv), info = LEVEL_INFO[lv];
    const units = s.lib.units.filter((u) => u.level === lv);
    return (
      <section key={lv} className={"level" + (p.unlocked ? "" : " locked")} data-level={lv}>
        <div className="level-head">
          <Ring size={46} stroke={3} progress={p.total ? p.done / p.total : 0}><span className="tiny lat code" dir="ltr">{lv}</span></Ring>
          <div><h2>{info.title}</h2><p className="hint">{info.blurb} · {Fa.n(p.done)} از {Fa.n(p.total)}</p></div>
        </div>
        {!p.unlocked && <button className="btn ghost" onClick={() => router.go(`/play/gate/${lv}`)}><Icon name="lock" size={18} /><span>آزمون جهش به این سطح</span></button>}
        {units.map((u) => (
          <div key={u.id} className="unit">
            <button className="unit-head" onClick={() => router.go(`/note/${u.id}`)}><b>{u.title}</b><span className="link">یادداشت دستور<Icon name="back" size={16} /></span></button>
            <ol className="lessons">
              {u.lessons.map((l) => {
                const st = s.lessonStatus(l.id), stars = s.stars(l.id);
                return (
                  <li key={l.id}>
                    <button className={"lesson " + st} disabled={st === "locked"} onClick={() => router.go(`/play/lesson/${l.id}`)}>
                      <span className="node">{st === "locked" ? <Icon name="lock" size={16} /> : st === "done" ? <Icon name="check" size={18} /> : <span className="dot" />}</span>
                      <span className="grow"><b><Mix text={l.title} /></b><span className="hint"><Mix text={l.goal} /></span></span>
                      <span className="mini-stars" role="img" aria-label={`${Fa.n(stars)} ستاره`}>{[1, 2, 3].map((i) => <Icon key={i} name="star" size={14} fill={i <= stars} />)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>
    );
  }
}

export class Practice extends View {
  render(): ReactNode {
    const s = this.s, n = s.seenWords.length;
    const groups = [["learning", "در حال یادگیری"], ["known", "آشنا"], ["mastered", "مسلط"]] as const;
    const count = (m: string) => s.seenWords.filter((w) => s.mastery(w.id) === m).length;
    return (
      <div className="screen">
        <Hud />
        <h1 className="title">مرور فاصله‌دار</h1>
        <p className="hint">هر واژه درست پیش از فراموشی دوباره می‌آید. هرچه بهتر بلد باشید، فاصله بیشتر می‌شود.</p>
        <button className="card hero" disabled={n < 4} onClick={() => router.go("/play/review")}>
          <span className="eyebrow">{Fa.n(s.dueCount)} مورد آمادهٔ مرور</span>
          <b className="hero-title">{n < 4 ? "نخست چند درس بخوانید" : "شروع مرور"}</b>
          <span className="btn primary small">مرور</span>
        </button>
        <div className="stats3">{groups.map(([k, label]) => <div key={k}><b className="num">{Fa.n(count(k))}</b><span>{label}</span></div>)}</div>
      </div>
    );
  }
}

type AtlasTab = "alpha" | "words" | "notes";
export class Atlas extends View<object, { pick: number }> {
  state = { pick: 0 };
  private get tab(): AtlasTab { const t = router.parts[1]; return t === "words" || t === "notes" ? t : "alpha"; }
  render(): ReactNode {
    const tab = this.tab;
    const tabs: [AtlasTab, string][] = [["alpha", "الفبا"], ["words", "واژه‌نامه"], ["notes", "دستور"]];
    return (
      <div className="screen">
        <Hud />
        <div className="seg" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => router.go("/atlas/" + k, true)}>{l}</button>)}</div>
        {tab === "alpha" && this.alpha()}
        {tab === "words" && this.words()}
        {tab === "notes" && this.notes()}
      </div>
    );
  }
  private alpha(): ReactNode {
    const p = this.state.pick, l = ALPHABET[p];
    return (
      <>
        {l && <div className="card intro"><Text face="script" text={l.glyph} big /><Text face="tr" text={l.t} big /><Speak text={l.t} letter /><bdi dir="ltr" className="lat code hint">{PronunciationGuide.letter(l.t).ipa}</bdi><p className="meaning"><Mix text={l.fa} /></p><bdi dir="ltr" className="lat code hint">{"U+" + (0x10b00 + p).toString(16).toUpperCase()}</bdi></div>}
        <div className="letters">{ALPHABET.map((x, i) => <button key={i} className={"letter" + (i === p ? " on" : "") + (x.rare ? " rare" : "")} onClick={() => this.setState({ pick: i })} aria-label={x.t}><span className="av" dir="rtl">{x.glyph}</span><span className="tr small" dir="ltr">{x.t}</span></button>)}</div>
        <p className="hint">نویسه‌های کم‌رنگ‌تر نادرند و بیشتر در دست‌نویس‌ها دیده می‌شوند. خط اوستایی از راست به چپ خوانده می‌شود.</p>
      </>
    );
  }
  private words(): ReactNode {
    const seen = this.s.seenWords.filter((w) => !w.letter);
    if (!seen.length) return <p className="hint">هنوز واژه‌ای نیاموخته‌اید. نخستین درس را بخوانید.</p>;
    return (
      <ul className="wordlist">{seen.map((w) => <li key={w.id}><span className={"mdot " + this.s.mastery(w.id)} /><Text face="script" text={w.av} fromTr /><Text face="tr" text={w.av} /><span className="fa grow"><Mix text={w.fa} /></span><Speak small text={w.av} /></li>)}</ul>
    );
  }
  private notes(): ReactNode {
    return <ul className="notes">{this.s.lib.units.map((u) => <li key={u.id}><button className="card slim" onClick={() => router.go(`/note/${u.id}`)}><span className="grow"><b><Mix text={u.note.title} /></b><span className="hint"><Mix text={`${LEVEL_INFO[u.level].cefr} · ${u.title}`} /></span></span><Icon name="back" size={18} /></button></li>)}</ul>;
  }
}

export class NoteReader extends View<{ id: string }> {
  render(): ReactNode {
    const u = this.s.lib.unit(this.props.id);
    return (
      <div className="screen">
        <div className="topbar"><button className="icon-btn" onClick={() => router.back("/atlas/notes")} aria-label="بازگشت"><Icon name="back" /></button></div>
        {u ? <><h1 className="title"><Mix text={u.title} /></h1><p className="hint"><Mix text={u.summary} /></p><NoteBlock note={u.note} /></> : <p>یافت نشد.</p>}
      </div>
    );
  }
}

export class You extends View<object, { code: string; msg: string }> {
  state = { code: "", msg: "" };
  private toggle(k: "sound" | "haptics" | "reduceMotion"): void { this.s.update((d) => { d.settings[k] = !d.settings[k]; }); }
  render(): ReactNode {
    const s = this.s, d = s.save, lv = s.level;
    const week = s.weekActivity();
    return (
      <div className="screen">
        <Hud />
        <section className="card profile">
          <Ring size={84} stroke={4} progress={lv.progress}><span className="num lvl">{Fa.n(lv.level)}</span></Ring>
          <div><h2>{lv.title}</h2><p className="hint">{Fa.n(lv.into)} از {Fa.n(lv.span)} امتیاز تا پایهٔ بعد</p><p className="hint"><Mix text={`توان تخمینی: ${s.band} (${Fa.n(Math.round(d.rating))})`} /></p></div>
        </section>
        <div className="stats3">
          <div><b className="num">{Fa.n(d.xp)}</b><span>امتیاز</span></div>
          <div><b className="num">{Fa.n(s.knownCount)}</b><span>مورد آموخته</span></div>
          <div><b className="num">{Fa.n(d.streak.best)}</b><span>بهترین زنجیره (روز)</span></div>
        </div>
        <section><h3>۲۸ روز گذشته</h3><div className="heat" role="img" aria-label="نمودار فعالیت ۲۸ روز گذشته">{week.map((x) => <i key={x.key} className={x.xp === 0 ? "" : x.xp < d.goal ? "a" : "b"} />)}</div></section>
        <section><h3>نشان‌ها</h3><div className="badges">{BadgeBook.all.map((b) => <div key={b.id} className={"badge" + (d.badges[b.id] ? " on" : "")}><Icon name="star" size={22} fill={!!d.badges[b.id]} /><b>{b.title}</b><span className="hint"><Mix text={b.desc} /></span></div>)}</div></section>
        <section><h3>هدف روزانه</h3><div className="goals">{DAILY_GOALS.map((g) => <button key={g.xp} className={"goal" + (d.goal === g.xp ? " on" : "")} onClick={() => s.update((x) => { x.goal = g.xp; })}><b>{g.name}</b><span>{g.note}</span></button>)}</div></section>
        <section><h3>تنظیمات</h3>
          <label className="switch"><span>صدا</span><input type="checkbox" checked={d.settings.sound} onChange={() => this.toggle("sound")} /></label>
          <label className="switch"><span>لرزش</span><input type="checkbox" checked={d.settings.haptics} onChange={() => this.toggle("haptics")} /></label>
          <label className="switch"><span>کاهش جنبش</span><input type="checkbox" checked={d.settings.reduceMotion} onChange={() => this.toggle("reduceMotion")} /></label>
        </section>
        {!install.standalone && (
          <section className="card note"><h3>نصب روی صفحهٔ اصلی</h3>
            {install.canPrompt ? <button className="btn primary" onClick={() => void install.prompt()}>نصب برنامه</button>
              : install.ios ? <p className="inline-icon"><Icon name="share" size={18} /><span>در Safari دکمهٔ اشتراک‌گذاری را بزنید، سپس «افزودن به صفحهٔ اصلی».</span></p>
              : <p>از منوی مرورگر گزینهٔ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را بزنید.</p>}
          </section>
        )}
        <section><h3>پشتیبان</h3>
          <div className="row gap"><button className="btn ghost" onClick={() => this.setState({ code: s.exportCode(), msg: "کد پشتیبان ساخته شد. آن را نگه دارید." })}>گرفتن کد</button>
            <button className="btn ghost" onClick={() => this.setState({ msg: s.importCode(this.state.code) ? "پیشرفت بازیابی شد." : "کد معتبر نیست." })}>بازیابی</button></div>
          <textarea className="field code" dir={this.state.code ? "auto" : "rtl"} rows={3} value={this.state.code} placeholder="کد پشتیبان را اینجا بچسبانید" onChange={(e) => this.setState({ code: e.target.value })} />
          {this.state.msg && <p className="hint">{this.state.msg}</p>}
          <button className="btn ghost danger" onClick={() => { if (window.confirm("همهٔ پیشرفت پاک شود؟")) { s.reset(); router.go("/", true); } }}>پاک‌کردن پیشرفت</button>
        </section>
        <footer className="about">
          <Logo size={30} />
          <div className="about-word"><span className="av big" dir="rtl">{AvestanScript.toScript("raocah-")}</span><span className="tr big" dir="ltr">raocah-</span></div>
          <p className="hint">واژهٔ اوستایی به معنی «روشنایی»؛ همریشهٔ «روز» و «روشن» در فارسی.</p>
        </footer>
      </div>
    );
  }
}
