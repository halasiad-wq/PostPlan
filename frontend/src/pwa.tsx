import { useEffect, useState } from "react";
import { useLanguage } from "./i18n";
import { Btn } from "./ui";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export default function PWA() {
  const { t } = useLanguage();
  const [offline, setOffline] = useState(!navigator.onLine),
    [update, setUpdate] = useState(false),
    [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    const before = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    const installed = () => setInstall(null);
    window.addEventListener("beforeinstallprompt", before);
    window.addEventListener("appinstalled", installed);
    let timer: number | undefined, reg: ServiceWorkerRegistration | undefined;
    const hadController = !!navigator.serviceWorker?.controller;
    const changed = () => {
      if (hadController) setUpdate(true);
    };
    navigator.serviceWorker?.addEventListener("controllerchange", changed);
    navigator.serviceWorker
      ?.register("/sw.js", { updateViaCache: "none" })
      .then((r) => {
        reg = r;
        timer = window.setInterval(() => r.update().catch(() => {}), 60000);
        r.update().catch(() => {});
      })
      .catch(() => {});
    const visibility = () => {
      if (document.visibilityState === "visible") reg?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
      window.removeEventListener("beforeinstallprompt", before);
      window.removeEventListener("appinstalled", installed);
      navigator.serviceWorker?.removeEventListener("controllerchange", changed);
      document.removeEventListener("visibilitychange", visibility);
      clearInterval(timer);
    };
  }, []);
  return (
    <>
      {offline && (
        <div className="offline-bar" role="status">
          {t("You are offline")} ·{" "}
          {t(
            "Your changes need a connection to the local server. Reconnect before saving.",
          )}
        </div>
      )}
      {update && (
        <div className="update-bar" role="status">
          <span>
            {t("A new version is ready.")}{" "}
            {t("Continue your current work, then update when you are ready.")}
          </span>
          <Btn variant="ghost" onClick={() => location.reload()}>
            {t("Update now")}
          </Btn>
        </div>
      )}
      {install && (
        <div className="update-bar">
          <span>{t("Install PostPlan")}</span>
          <Btn
            variant="ghost"
            onClick={async () => {
              await install.prompt();
              await install.userChoice;
              setInstall(null);
            }}
          >
            {t("Install")}
          </Btn>
        </div>
      )}
    </>
  );
}
