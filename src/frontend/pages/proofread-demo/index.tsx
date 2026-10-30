import { useState } from "react";
import { ProofreadExecuteButton } from "@/frontend/components/proofread/proofread-execute-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/frontend/components/ui/card";

const ProofreadDemoPage = () => {
  const [documentId] = useState("demo-document-123");
  const [document] = useState({
    paragraphs: [
      { id: "p1", text: "This is a sample document for proofreading." },
      { id: "p2", text: "It contains multiple paragraphs to test the system." },
    ],
  });

  return (
    <div className="container mx-auto max-w-4xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>Proofread Demo</CardTitle>
          <CardDescription>
            Execute proofread rules across all categories for the current
            document.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProofreadExecuteButton
            documentId={documentId}
            document={document}
            className="w-full"
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default ProofreadDemoPage;
