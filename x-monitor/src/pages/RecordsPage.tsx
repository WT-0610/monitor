import { useState } from "react";
import { ActionsPage } from "./ActionsPage";
import { LogsPage } from "./LogsPage";
import type { Platform } from "../data/api";
import type { LogLine } from "../data/types";

interface Props {
  platformLabel: Record<Platform, string>;
  logs: LogLine[];
  monitorStatus: Record<"weibo" | "x", { running?: boolean; completed?: number }>;
  onToast: (text: string) => void;
}

export function RecordsPage({ platformLabel, logs, monitorStatus, onToast }: Props) {
  const [tab, setTab] = useState<"actions" | "logs">(
    () => window.location.hash.startsWith("#logs") ? "logs" : "actions",
  );
  const active = tab;

  return (
    <div className="page records-page">
      <div className="records-tabs" role="tablist" aria-label="记录类型">
        <button role="tab" aria-selected={active === "actions"} className={active === "actions" ? "on" : ""} onClick={() => setTab("actions")}>转关记录</button>
        <button role="tab" aria-selected={active === "logs"} className={active === "logs" ? "on" : ""} onClick={() => setTab("logs")}>运行日志</button>
        {active === "logs" && <span className="records-scope">全部平台</span>}
      </div>
      {active === "actions"
        ? <ActionsPage platform="all" platformLabel={platformLabel} onToast={onToast} />
        : <>
          <div className="panel log-monitor-status" aria-label="监控进度">
            {(["weibo", "x"] as const).map((platform) => {
              const { running, completed } = monitorStatus[platform];
              const when = completed ? new Date(completed * 1000).toLocaleString("zh-CN", {
                month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
              }) : "";
              return <span key={platform}>
                <b>{platform === "weibo" ? "微博" : "X"}</b>
                {" · "}{running === undefined ? "等待状态" : running ? "监控中" : "已停止"}
                {" · "}{when ? `最近完成 ${when}` : "尚无完成记录"}
              </span>;
            })}
          </div>
          <LogsPage logs={logs} />
        </>}
    </div>
  );
}
