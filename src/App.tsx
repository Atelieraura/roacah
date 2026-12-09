import { type ReactNode } from "react";
import { Play } from "./ui/Play.tsx";
import { Atlas, NoteReader, Path, Practice, Welcome, You } from "./ui/Screens.tsx";
import { Backdrop, TabBar, View, router } from "./ui/kit.tsx";

export class App extends View {
  private route(): ReactNode {
    const [a, b, c] = router.parts;
    switch (a) {
      case "play": return <Play key={router.path} spec={[b ?? "review", c ?? ""]} />;
      case "practice": return <Practice />;
      case "atlas": return <Atlas />;
      case "note": return <NoteReader key={b} id={b ?? ""} />;
      case "you": return <You />;
      default: return <Path />;
    }
  }
  render(): ReactNode {
    const onboarded = this.s.save.onboarded;
    const playing = router.parts[0] === "play";
    return (
      <div className="app">
        <Backdrop />
        {onboarded ? this.route() : <Welcome />}
        {onboarded && !playing && <TabBar />}
      </div>
    );
  }
}
