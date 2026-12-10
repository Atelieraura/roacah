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

/** Raocah mark: a rising sun on the horizon with a long horizon line and a single light below. Traced from the brand artwork. */
const LOGO_PATH = "M1079.0 629.0L1069.0 627.0L1020.0 625.0L1019.0 624.0L903.0 620.0L902.0 619.0L873.0 619.0L872.0 618.0L829.0 618.0L828.0 617.0L751.0 617.0L749.0 616.0L748.0 617.0L665.0 617.0L664.0 618.0L591.0 619.0L576.0 615.0L568.0 611.0L555.0 599.0L546.0 582.0L540.0 553.0L537.0 571.0L530.0 591.0L522.0 602.0L514.0 609.0L505.0 614.0L486.0 619.0L411.0 618.0L410.0 617.0L237.0 617.0L236.0 618.0L201.0 618.0L200.0 619.0L102.0 622.0L101.0 623.0L12.0 627.0L0.0 629.0L19.0 632.0L125.0 636.0L126.0 637.0L146.0 637.0L147.0 638.0L167.0 638.0L168.0 639.0L243.0 641.0L244.0 642.0L369.0 644.0L370.0 645.0L376.0 644.0L379.0 645.0L384.0 644.0L390.0 645.0L416.0 645.0L417.0 644.0L467.0 645.0L485.0 648.0L502.0 656.0L507.0 660.0L518.0 672.0L524.0 683.0L532.0 709.0L539.0 764.0L541.0 761.0L545.0 722.0L550.0 699.0L555.0 684.0L562.0 671.0L571.0 661.0L579.0 655.0L595.0 648.0L610.0 645.0L635.0 645.0L636.0 644.0L637.0 645.0L642.0 644.0L645.0 645.0L652.0 644.0L657.0 645.0L714.0 644.0L718.0 645.0L719.0 644.0L762.0 644.0L763.0 643.0L797.0 643.0L798.0 642.0L839.0 642.0L840.0 641.0L911.0 639.0L912.0 638.0L977.0 636.0L996.0 634.0L1059.0 632.0L1060.0 631.0L1072.0 631.0ZM65.0 480.0L66.0 482.0L139.0 519.0L196.0 551.0L227.0 570.0L281.0 607.0L287.0 606.0L302.0 564.0L317.0 535.0L315.0 532.0L306.0 531.0L227.0 515.0L194.0 507.0L161.0 501.0L152.0 498.0L138.0 496.0L125.0 492.0L93.0 486.0L80.0 482.0ZM1015.0 479.0L1012.0 478.0L997.0 481.0L988.0 484.0L906.0 501.0L893.0 505.0L879.0 507.0L834.0 518.0L773.0 530.0L763.0 533.0L763.0 536.0L780.0 570.0L791.0 603.0L793.0 606.0L798.0 607.0L831.0 583.0L883.0 550.0L940.0 518.0L1006.0 485.0ZM313.0 600.0L313.0 606.0L315.0 607.0L372.0 607.0L373.0 606.0L387.0 607.0L388.0 606.0L462.0 605.0L476.0 603.0L485.0 599.0L492.0 598.0L500.0 591.0L505.0 590.0L506.0 583.0L511.0 579.0L512.0 580.0L517.0 579.0L526.0 567.0L531.0 557.0L533.0 549.0L533.0 543.0L535.0 539.0L537.0 525.0L538.0 512.0L540.0 510.0L542.0 512.0L546.0 545.0L553.0 565.0L562.0 574.0L562.0 577.0L565.0 581.0L571.0 583.0L578.0 593.0L585.0 595.0L592.0 601.0L620.0 606.0L764.0 607.0L767.0 605.0L767.0 601.0L759.0 578.0L747.0 553.0L736.0 535.0L709.0 501.0L680.0 475.0L647.0 454.0L628.0 445.0L605.0 437.0L565.0 429.0L537.0 429.0L536.0 428.0L505.0 430.0L468.0 439.0L445.0 448.0L427.0 457.0L394.0 479.0L363.0 509.0L351.0 524.0L333.0 552.0L321.0 577.0ZM886.0 225.0L880.0 228.0L753.0 342.0L653.0 429.0L653.0 432.0L670.0 441.0L691.0 455.0L706.0 467.0L726.0 486.0L729.0 485.0L745.0 451.0L782.0 384.0L837.0 297.0L884.0 230.0ZM192.0 223.0L197.0 233.0L252.0 313.0L288.0 370.0L324.0 432.0L352.0 486.0L354.0 486.0L374.0 467.0L392.0 453.0L410.0 441.0L427.0 432.0L427.0 429.0L411.0 414.0L389.0 396.0L378.0 385.0L373.0 382.0L208.0 235.0ZM540.0 0.0L537.0 13.0L533.0 62.0L531.0 70.0L531.0 79.0L523.0 134.0L522.0 149.0L514.0 198.0L514.0 206.0L512.0 213.0L506.0 262.0L500.0 295.0L500.0 302.0L484.0 399.0L485.0 407.0L523.0 402.0L565.0 402.0L589.0 406.0L595.0 406.0L596.0 404.0L581.0 313.0L578.0 283.0L575.0 271.0L575.0 262.0L573.0 256.0L570.0 227.0L563.0 187.0L563.0 178.0L561.0 171.0L555.0 118.0L553.0 112.0L553.0 104.0L544.0 36.0L542.0 8.0Z";

export class Logo extends PureComponent<{ size?: number }> {
  render(): ReactNode {
    const s = this.props.size ?? 32;
    return (
      <svg className="icon" width={s} height={s} viewBox="0 0 1079 1079" aria-hidden="true">
        <path transform="translate(0 157.5)" d={LOGO_PATH} fill="var(--ink)" fillRule="evenodd" />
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
