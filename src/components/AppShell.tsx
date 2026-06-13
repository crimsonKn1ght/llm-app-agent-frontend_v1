import type { ReactNode } from "react";

type AppShellProps = {
  sidebar: ReactNode;
  header: ReactNode;
  messages: ReactNode;
  composer: ReactNode;
};

export function AppShell({ sidebar, header, messages, composer }: AppShellProps) {
  return (
    <div className="app-shell">
      {sidebar}
      <section className="chat-workspace">
        {header}
        <main className="chat-main">
          <div className="chat-main-inner">{messages}</div>
        </main>
        {composer}
      </section>
    </div>
  );
}
