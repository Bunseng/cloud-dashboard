import { TooltipProvider } from "@/components/ui/tooltip";

import { FirstUserProvider } from "./firstusersrc/FirstUserContext";
import { SidebarStyleProvider } from "./context/SidebarStyleContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AssistantProvider } from "./context/AssistantContext";
import { DatabaseBackupProvider } from "./pages/database/DatabaseBackupContext";
import { VpsSnapshotProvider } from "./pages/vps/VpsSnapshotContext";
import { PlanScheduleProvider } from "./context/PlanScheduleContext";
import { AccountBalanceProvider } from "./context/AccountBalanceContext";
import { ProjectProvider } from "./context/ProjectContext";
import { AccessProvider } from "./context/AccessContext";
import DashboardPage from "./DashboardPage";

function App() {
  return (
    /* Outermost of the app's providers: which sidebar to draw is a
       browser preference, independent of who you are, which project is
       open, or what an organization grants. */
    <ThemeProvider>
    <AssistantProvider>
    <SidebarStyleProvider>
      <FirstUserProvider>
        <ProjectProvider>
          {/* Inside ProjectProvider: access is derived per project. */}
          <AccessProvider>
          <DatabaseBackupProvider>
            <VpsSnapshotProvider>
              <PlanScheduleProvider>
                <AccountBalanceProvider>
                  <TooltipProvider delayDuration={200}>
                    <DashboardPage />
                  </TooltipProvider>
                </AccountBalanceProvider>
              </PlanScheduleProvider>
            </VpsSnapshotProvider>
          </DatabaseBackupProvider>
          </AccessProvider>
        </ProjectProvider>
      </FirstUserProvider>
    </SidebarStyleProvider>
    </AssistantProvider>
    </ThemeProvider>
  );
}

export default App;
