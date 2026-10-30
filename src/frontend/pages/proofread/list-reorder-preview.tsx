import { Button } from "@frontend/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface ListReorderPreviewProps {
  originalList: string;
  changeDiff: string;
  onBack: () => void;
}

export const ListReorderPreview = ({
  originalList,
  changeDiff,
  onBack,
}: ListReorderPreviewProps) => {
  // Parse HTML string to extract list items with their changed status
  const parseListItemsWithStatus = (
    html: string,
  ): Array<{ text: string; hasDataChanged: boolean }> => {
    const items: Array<{ text: string; hasDataChanged: boolean }> = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const paragraphs = doc.querySelectorAll("p");
    paragraphs.forEach((p) => {
      const text = p.textContent || "";
      // Check for data-changed="true" or data-changed='true' attribute
      const dataChanged = p.getAttribute("data-changed");
      const hasDataChangedAttr =
        dataChanged === "true" ||
        dataChanged === "'true'" ||
        dataChanged === '"true"';

      // Also check for data="changed" or data='changed' (alternative format)
      const dataAttr = p.getAttribute("data");
      const hasDataChanged =
        hasDataChangedAttr ||
        dataAttr === "changed" ||
        dataAttr === "'changed'" ||
        dataAttr === '"changed"';

      items.push({ text, hasDataChanged });
    });
    return items;
  };

  const originalItemsWithStatus = parseListItemsWithStatus(originalList);
  const changedItemsWithStatus = parseListItemsWithStatus(changeDiff);

  // Helper function to truncate text to 6 words
  const truncateToWords = (text: string, maxWords: number = 6): string => {
    const words = text.trim().split(/\s+/);
    if (words.length <= maxWords) {
      return text;
    }
    return words.slice(0, maxWords).join(" ") + " ...";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="h-8 w-8 p-0"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h3 className="text-sm font-medium">List Reorder Preview</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-300 bg-gray-50">
              <th className="px-4 py-2 text-left font-medium text-gray-700">
                Original List
              </th>
              <th className="px-4 py-2 text-left font-medium text-gray-700">
                New List
              </th>
            </tr>
          </thead>
          <tbody>
            {originalItemsWithStatus.map((originalItemData, index) => {
              const newItemData = changedItemsWithStatus[index] || {
                text: "",
                hasDataChanged: false,
              };

              // Original List: Red if data-changed="true"
              const originalIsRed = originalItemData.hasDataChanged;

              // New List: Green if data-changed="true"
              const newIsGreen = newItemData.hasDataChanged;

              return (
                <tr key={index} className="border-b border-gray-200">
                  <td
                    className={`px-4 py-2 font-medium ${originalIsRed ? "text-red-600" : "text-gray-700"}`}
                    title={originalItemData.text}
                  >
                    {truncateToWords(originalItemData.text)}
                  </td>
                  <td
                    className={`px-4 py-2 font-medium ${newIsGreen ? "text-green-600" : "text-gray-700"}`}
                    title={newItemData.text}
                  >
                    {truncateToWords(newItemData.text)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
