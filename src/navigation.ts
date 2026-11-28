import { useCallback, useEffect, useState } from "react";
import { BackHandler, Platform } from "react-native";
import { TabId } from "./components/TabBar";

export type AppRoute = {
  tab: TabId;
  subScreen?: "history";
};

export function useAppNavigation(initialTab: TabId = "home") {
  const [stack, setStack] = useState<AppRoute[]>([{ tab: initialTab }]);
  const [visitedTabs, setVisitedTabs] = useState<Record<TabId, boolean>>({
    home: initialTab === "home",
    chat: initialTab === "chat",
    journal: initialTab === "journal",
    wellness: initialTab === "wellness",
    settings: initialTab === "settings",
  });

  const current = stack[stack.length - 1];

  const navigate = useCallback((tab: TabId, subScreen?: "history") => {
    setVisitedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (top.tab === tab && top.subScreen === subScreen) return prev;
      const next = [...prev, { tab, subScreen }];
      return next.length > 20 ? next.slice(-20) : next;
    });
  }, []);

  const goBack = useCallback((): boolean => {
    if (stack.length > 1) {
      setStack((prev) => prev.slice(0, -1));
      return true;
    }
    if (current.subScreen) {
      setStack([{ tab: current.tab }]);
      return true;
    }
    if (current.tab !== "home") {
      setStack([{ tab: "home" }]);
      return true;
    }
    return false;
  }, [stack.length, current.subScreen, current.tab]);

  // Native Android hardware/gesture back support
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => sub.remove();
  }, [goBack]);

  return {
    activeTab: current.tab,
    subScreen: current.subScreen,
    canGoBack: stack.length > 1 || current.tab !== "home" || Boolean(current.subScreen),
    visitedTabs,
    navigate,
    goBack,
  };
}
