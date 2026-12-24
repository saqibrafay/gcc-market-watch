import { memo, useEffect, useRef } from "react";
import { useStrings } from "../i18n";
import { useTheme } from "../lib/theme";

type Props = {
  /** Widget script name, e.g. "symbol-profile" or "technical-analysis". */
  widget: string;
  config: Record<string, unknown>;
  height: number;
  title?: string;
};

/**
 * Official TradingView embed widget (free). Only use widget/symbol pairs listed
 * as working in docs/FEASIBILITY.md: price widgets are blocked for Saudi, UAE
 * and Qatar symbols. Keep TradingView's attribution visible.
 */
function TradingViewWidget({ widget, config, height, title }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const t = useStrings();
  const configJson = JSON.stringify({
    colorTheme: theme,
    // isTransparent renders white inside the iframe for some widgets; keep it off.
    locale: t.tradingViewLocale,
    width: "100%",
    height,
    ...config,
  });

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    // Only load once the panel is nearly on screen: most visitors never scroll
    // this far, and each widget is a sizeable third-party download.
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      near.disconnect();
      const inner = document.createElement("div");
      inner.className = "tradingview-widget-container__widget";
      const script = document.createElement("script");
      script.src = `https://s3.tradingview.com/external-embedding/embed-widget-${widget}.js`;
      script.async = true;
      script.textContent = configJson;
      host.replaceChildren(inner, script);
    }, { rootMargin: "400px" });
    near.observe(host);
    return () => {
      near.disconnect();
      // A script still downloading will run anyway and look inside its parent,
      // so hand its nodes a parent off the page instead of leaving them none.
      document.createElement("div").append(...host.childNodes);
    };
  }, [widget, configJson]);

  // The widget script styles its own container, so size an outer wrapper.
  return (
    <div style={{ height }} title={title}>
      <div ref={ref} className="tradingview-widget-container" style={{ height: "100%" }} />
    </div>
  );
}

export default memo(TradingViewWidget);
