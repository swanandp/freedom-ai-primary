import { useEffect } from "react";
import { useAtomValue } from "jotai";
import { Routes, Route } from "react-router";

import { AppHeader } from "@frontend/components/app-header";
import { modeAtom, Mode } from "@frontend/atoms/modes";
import Assistant from "@frontend/components/assistant/assistant";
import New from "@frontend/components/assistant/new";
import useSetupDocument from "@frontend/hooks/document/useSetupDocument";
import { HistoryPage } from "@frontend/pages/history";
import { PlaybookPage } from "@frontend/pages/playbook";
import { PlaybookDetailsPage } from "@frontend/pages/playbook-details";
import { AddRulePage } from "@frontend/pages/add-rule";
import { PlaybookExecutePage } from "@/frontend/pages/playbook-execute";
import { PlaybookExecutionDetailsPage } from "@/frontend/pages/playbook-execution-details";
import ProofreadPage from "@frontend/pages/proofread";

const Home = () => {
  const { setupDocument } = useSetupDocument();
  const mode = useAtomValue(modeAtom);

  useEffect(() => {
    setupDocument();
  }, [setupDocument]);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <AppHeader />
      <div className="flex min-h-0 flex-1 flex-col">
        <Routes>
          {mode === Mode.ASSISTANT && (
            <>
              <Route path="assistant/conversations/new" element={<New />} />
              <Route
                path="assistant/conversations/:id"
                element={<Assistant />}
              />
            </>
          )}
          {mode === Mode.PLAYBOOK && (
            <>
              <Route path="playbook" element={<PlaybookPage />} />
              <Route path="playbook/:id" element={<PlaybookDetailsPage />} />
              <Route path="playbook/:id/add-rule" element={<AddRulePage />} />
              <Route
                path="playbook/:id/execute"
                element={<PlaybookExecutePage />}
              />
              <Route
                path="playbook/executions/:id"
                element={<PlaybookExecutionDetailsPage />}
              />
            </>
          )}
          {mode === Mode.PROOFREAD && (
            <>
              <Route path="proofread" element={<ProofreadPage />} />
            </>
          )}
          <Route path="/history" element={<HistoryPage />} />
        </Routes>
      </div>
    </div>
  );
};

export default Home;
