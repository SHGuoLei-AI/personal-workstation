import { Sidebar } from './components/layout/Sidebar';
import { MainPanel } from './components/layout/MainPanel';
import { StatusBar } from './components/layout/StatusBar';
import { AutoRefresh } from './components/layout/AutoRefresh';
import { AgentPanel } from './components/agent/AgentPanel';

export function App() {
  return (
    <div className="flex flex-col h-full">
      <AutoRefresh />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <MainPanel />
      </div>
      <StatusBar />
      <AgentPanel />
    </div>
  );
}
