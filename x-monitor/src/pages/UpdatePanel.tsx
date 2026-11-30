import { useEffect, useState } from "react";
import { api } from "../data/api";

type DesktopUpdate = { tag: string; size: number; notes: string };
const desktopApi = () => (window as Window & {
  pywebview?: { api?: {
    check_desktop_update?: () => Promise<DesktopUpdate | null>;
    install_desktop_update?: (tag: string) => Promise<void>;
  } };
}).pywebview?.api;

export function UpdatePanel() {
  const [desktop, setDesktop] = useState<DesktopUpdate | null>(null);
  const [desktopError, setDesktopError] = useState("");


  const [current, setCurrent] = useState("");
  const [latest, setLatest] = useState("");
  const [available, setAvailable] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    void api.updateStatus().then((status) => {
      setCurrent(status.current || "");
    }).catch((e) => setMessage(`无法读取界面版本：${(e as Error).message}`));
  }, []);
  const check = async () => {
    setBusy(true); setMessage("");
    setAvailable(false); setLatest(""); setNotes("");
    try {
      setDesktop(null);
      setDesktopError("");
      const native = desktopApi();
      const desktopCheck = native?.check_desktop_update?.()
        .then(setDesktop)
        .catch(() => setDesktopError("无法检查客户端更新"));
      const result = await api.updateCheck().finally(async () => { await desktopCheck; });
      setCurrent(result.current); setLatest(result.latest);
      setAvailable(result.available); setNotes(result.notes || "");
      setMessage(result.available ? `发现 ${result.latest}` : result.latest ? "当前已是最新界面版本" : "还没有可安装的界面更新");
    } catch (e) { setMessage(`检查失败：${(e as Error).message}`); }
    finally { setBusy(false); }
  };
  const install = async () => {
    if (!available || !latest) return;
    setBusy(true); setMessage("");
    try {
      await api.updateInstall(latest);
      window.location.reload();
    } catch (e) { setMessage(`更新失败：${(e as Error).message}；旧界面仍可使用`); setBusy(false); }
  };
  const installDesktop = async () => {
    if (!desktop || busy) return;
    setBusy(true);
    setDesktopError("");
    try {
      const installUpdate = desktopApi()?.install_desktop_update;
      if (!installUpdate) throw new Error("客户端更新不可用");
      await installUpdate(desktop.tag);
      setMessage("安装向导已打开。按提示关闭客户端和后台后继续。");
    } catch (e) {
      setDesktopError(`无法下载安装包：${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  return <div className="update-panel">
    {desktop && <div>
      <strong>客户端更新 {desktop.tag} · {(desktop.size / 1048576).toFixed(1)} MB</strong>
      {desktop.notes && <p className="update-notes" style={{ whiteSpace: "pre-wrap" }}>{desktop.notes}</p>}
      <button className="primary-btn" disabled={busy} onClick={() => void installDesktop()}>下载并安装</button>
    </div>}
    {desktopError && <p role="status">{desktopError}</p>}
    <div className="update-row">
      <span>界面版本：{current || "读取中"}</span>
      <button className="secondary-btn" disabled={busy} onClick={() => void check()}>{busy ? "处理中…" : "检查更新"}</button>
      {available && <button className="primary-btn" disabled={busy} onClick={() => void install()}>安装更新</button>}
    </div>
    {available && notes && <div><strong>更新内容</strong><p className="update-notes" style={{ whiteSpace: "pre-wrap" }}>{notes}</p></div>}
    {message && <p className="muted" role="status">{message}</p>}
  </div>;
}
