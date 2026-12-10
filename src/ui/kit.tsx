import { Component, Fragment, PureComponent, type ReactNode } from "react";
import { Fa } from "../core/Fa.ts";
import { AvestanScript } from "../core/Script.ts";
import type { Face } from "../engine/Exercise.ts";
import { AppStore } from "../services/AppStore.ts";
import { InstallHelper } from "../services/Install.ts";
import { Router } from "../services/Router.ts";
import { SafeStorage } from "../services/Storage.ts";

export const store = new AppStore(new SafeStorage());
export const router = new Router();
export const install = new InstallHelper();

/** Base class for screens: re-renders whenever progress or the route changes. */
export abstract class View<P = object, S = object> extends Component<P, S> {
  private off: (() => void)[] = [];
  componentDidMount(): void { this.off = [store.subscribe(() => this.forceUpdate()), router.subscribe(() => this.forceUpdate()), install.onChange(() => this.forceUpdate())]; }
  componentWillUnmount(): void { this.off.forEach((f) => f()); }
  protected get s(): AppStore { return store; }
}

/**
 * Persian text that may contain Latin words. Every Latin run is wrapped in an isolated left to right span, which is
 * the correct way to embed transliteration in right to left prose (the Unicode bidi algorithm alone misplaces
 * hyphens, brackets and the order of neighbouring runs).
 */
export class Mix extends PureComponent<{ text: string }> {
  render(): ReactNode {
    return (
      <>
        {Fa.segments(this.props.text).map((s, i) => s.lat
          ? <bdi key={i} dir="ltr" className={Fa.isCode(s.t) ? "lat code" : "lat"}>{s.t}</bdi>
          : <Fragment key={i}>{s.t}</Fragment>)}
      </>
    );
  }
}

export type IconName = "path" | "practice" | "atlas" | "you" | "flame" | "check" | "close" | "back" | "lock" | "star" | "share" | "sound";
/** One 24 grid, 1.75 stroke, every glyph centred on (12,12). In a right to left app "back" points right. */
const ICONS: Record<IconName, ReactNode> = {
  path: <><circle cx="6" cy="19" r="3" /><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" /><circle cx="18" cy="5" r="3" /></>,
  practice: <><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></>,
  atlas: <><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></>,
  you: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  check: <path d="M20 6 9 17l-5-5" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  back: <path d="m9 18 6-6-6-6" />,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
  sound: <><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></>,
  share: <><path d="M12 2v13" /><path d="m16 6-4-4-4 4" /><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /></>,
};
export class Icon extends PureComponent<{ name: IconName; size?: number; fill?: boolean }> {
  render(): ReactNode {
    const { name, size = 22, fill } = this.props;
    return (
      <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {ICONS[name]}
      </svg>
    );
  }
}

/** Raocah mark: a half sun on the horizon with five rays. The single light source of the brand. */
export class Logo extends PureComponent<{ size?: number }> {
  render(): ReactNode {
    const s = this.props.size ?? 32;
    return (
      <svg className="icon" width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
        <path d="M16 42a16 16 0 0 1 32 0z" fill="var(--ink)" />
        <path d="M8 42h48" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        <g stroke="var(--diamond)" strokeWidth="3" strokeLinecap="round"><path d="M32 14v6M17 19l3.5 4.5M47 19l-3.5 4.5M9 31l5 2M55 31l-5 2" /></g>
        <path d="M20 50h24" stroke="var(--ink-3)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
}

export class Ring extends PureComponent<{ size: number; stroke: number; progress: number; children?: ReactNode }> {
  render(): ReactNode {
    const { size, stroke, progress, children } = this.props;
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return (
      <span className="ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)", display: "block" }}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--diamond-deep)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, progress)))} style={{ transition: "stroke-dashoffset .6s var(--ease)" }} />
        </svg>
        <span className="ring-in">{children}</span>
      </span>
    );
  }
}

/** Renders text in one of three faces. Script faces are converted from transliteration on the fly. */
export class Text extends PureComponent<{ face: Face; text: string; big?: boolean; fromTr?: boolean }> {
  render(): ReactNode {
    const { face, text, big, fromTr } = this.props;
    if (face === "script") return <span className={"av" + (big ? " big" : "")} dir="rtl" lang="ae">{fromTr ? AvestanScript.toScript(text) : text}</span>;
    if (face === "tr") return <span className={"tr" + (big ? " big" : "")} dir="ltr">{text}</span>;
    return <span className="fa"><Mix text={text} /></span>;
  }
}

export class TabBar extends View {
  private static readonly TABS: { to: string; label: string; icon: IconName }[] = [
    { to: "/", label: "مسیر", icon: "path" }, { to: "/practice", label: "مرور", icon: "practice" },
    { to: "/atlas", label: "دفتر", icon: "atlas" }, { to: "/you", label: "من", icon: "you" },
  ];
  render(): ReactNode {
    const cur = router.parts[0] ?? "";
    return (
      <nav className="tabbar" aria-label="ناوبری اصلی">
        <div className="tabbar-in">
          {TabBar.TABS.map((t) => {
            const on = (t.to === "/" ? cur === "" : cur === t.to.slice(1)) || (t.to === "/atlas" && cur === "note");
            return (
              <button key={t.to} type="button" className={"tab" + (on ? " on" : "")} aria-current={on ? "page" : undefined} onClick={() => router.go(t.to === "/atlas" ? "/atlas/" + (router.parts[0] === "atlas" ? router.parts[1] ?? "alpha" : "alpha") : t.to, true)}>
                <Icon name={t.icon} size={24} /><span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }
}

export class Hud extends View {
  render(): ReactNode {
    const s = this.s, p = Math.min(1, s.todayXp / s.save.goal);
    return (
      <header className="hud">
        <div className="brand"><Logo size={40} /><div className="brand-text"><span className="wordmark">Raocah</span><span className="sub">اوستایی برای فارسی‌زبانان</span></div></div>
        <div className="hud-stats">
          <span className={"hud-stat" + (s.streakDoneToday ? " lit" : "")} aria-label="روزهای پیاپی"><Icon name="flame" size={20} /><b className="num">{Fa.n(s.streak)}</b></span>
          <Ring size={44} stroke={3} progress={p}><span className="num hud-lvl">{Fa.n(s.level.level)}</span></Ring>
        </div>
      </header>
    );
  }
}

/** Speaker button. Letters are played alone with a vowel where needed; words and phrases are played as written. */
export class Speak extends PureComponent<{ text: string; letter?: boolean; small?: boolean }> {
  render(): ReactNode {
    const { text, letter, small } = this.props;
    return (
      <button type="button" className={"speak" + (small ? " sm" : "")} aria-label="شنیدن تلفظ" onClick={(e) => { e.stopPropagation(); if (letter) store.voice.letter(text); else store.voice.say(text); }}>
        <Icon name="sound" size={small ? 18 : 22} />
      </button>
    );
  }
}

export class Backdrop extends PureComponent {
  render(): ReactNode {
    return (
      <div className="backdrop" aria-hidden="true">
        <div className="backdrop-light" />
        <svg className="backdrop-halo" viewBox="0 0 800 400" preserveAspectRatio="xMidYMin slice">
          <g fill="none" stroke="currentColor" strokeWidth="1">{[120, 190, 260, 330, 400].map((r) => <circle key={r} cx="400" cy="0" r={r} />)}</g>
        </svg>
        <div className="backdrop-grain" />
      </div>
    );
  }
}
