import { Component, PureComponent, type ReactNode } from "react";
import { AppStore } from "../services/AppStore.ts";
import { InstallHelper } from "../services/Install.ts";
import { Router } from "../services/Router.ts";
import { SafeStorage } from "../services/Storage.ts";
import { AvestanScript } from "../core/Script.ts";
import type { Face } from "../engine/Exercise.ts";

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

export type IconName = "path" | "practice" | "atlas" | "you" | "flame" | "check" | "close" | "back" | "lock" | "star" | "share";
const PATHS: Record<IconName, string> = {
  path: "M5 19c0-4 4-4 4-8s-4-4-4-8M19 5c0 4-4 4-4 8s4 4 4 8",
  practice: "M4 12a8 8 0 1 0 3-6.2M4 4v4h4",
  atlas: "M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM9 4v12",
  you: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  back: "M9 5l7 7-7 7",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  share: "M12 15V4M8 8l4-4 4 4M6 12v8h12v-8",
};
export class Icon extends PureComponent<{ name: IconName; size?: number; fill?: boolean }> {
  render(): ReactNode {
    const { name, size = 22, fill } = this.props;
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={PATHS[name]} />
      </svg>
    );
  }
}

/** Raocah mark: a half sun on the horizon with five rays. The single light source of the brand. */
export class Logo extends PureComponent<{ size?: number }> {
  render(): ReactNode {
    const s = this.props.size ?? 32;
    return (
      <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
        <path d="M16 42a16 16 0 0 1 32 0z" fill="var(--ink)" />
        <path d="M8 42h48" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        <g stroke="var(--diamond)" strokeWidth="3" strokeLinecap="round">
          <path d="M32 14v6M17 19l3.5 4.5M47 19l-3.5 4.5M9 31l5 2M55 31l-5 2" />
        </g>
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
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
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
    return <span className="fa">{text}</span>;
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
      <nav className="tabbar" aria-label="ناوبری">
        <div className="tabbar-in">
          {TabBar.TABS.map((t) => {
            const on = (t.to === "/" ? cur === "" : cur === t.to.slice(1)) || (t.to === "/atlas" && cur === "note");
            return <a key={t.to} href={"#" + t.to} className={"tab" + (on ? " on" : "")} aria-current={on ? "page" : undefined}><Icon name={t.icon} /><span>{t.label}</span></a>;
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
        <div className="row"><Logo size={34} /><div><div className="wordmark">Raocah</div><div className="sub">اوستایی برای فارسی‌زبانان</div></div></div>
        <div className="row hud-stats">
          <span className={"hud-stat" + (s.streakDoneToday ? " lit" : "")} title="روزهای پیاپی"><Icon name="flame" size={18} fill={s.streakDoneToday} /><b className="num">{s.streak}</b></span>
          <Ring size={44} stroke={3} progress={p}><span className="num hud-lvl">{s.level.level}</span></Ring>
        </div>
      </header>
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
