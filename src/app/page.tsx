import { ChatPanel } from "@/components/chat/chat-panel";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-3 py-4 sm:px-4">
      <ChatPanel />
    </main>
  );
}
