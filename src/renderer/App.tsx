import { Sidebar } from './components/layout/Sidebar';
import { MainPanel } from './components/layout/MainPanel';
import { AgentPanel } from './components/agent/AgentPanel';

export function App() {
  return (
    <>
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <MainPanel />
      </div>
      <AgentPanel />
    </>
  );
}
