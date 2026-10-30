export const extractParagraphFromHTMLString = (htmlString: string) => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, "text/html");
  const paras = doc.querySelectorAll("p");

  if (paras.length === 0) {
    const newPara = doc.createElement("p");
    newPara.innerHTML = htmlString;
    doc.body.appendChild(newPara);
  }
  return doc.querySelectorAll("p");
};

export async function clearParagraphAndApplyStyle(
  context: Word.RequestContext,
  paragraph: Word.Paragraph,
  htmlContent: string,
) {
  try {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = htmlContent;

    const pElement = tempDiv.querySelector("p");
    const style = pElement?.style || {
      fontSize: "12",
      fontFamily: "Times New Roman",
      textAlign: "Left",
    };

    const fontSize = Number.parseInt(style.fontSize || "12");
    const fontFamily = style.fontFamily || "Times New Roman";
    const textAlign = style.textAlign || "Left";
    const paraStyle = pElement?.getAttribute("data-ccp-parastyle") || "Normal";
    const listLevel = pElement?.getAttribute("list-level") || "";

    paragraph.load([
      "style",
      "styleBuiltIn",
      "isListItem",
      "listItemOrNullObject/listString",
      "text",
    ]);
    await context.sync();

    // Check if paragraph is already a list item (auto-continued from previous list item)
    const wasListItem = paragraph.isListItem;

    // Only change style if not a list item, to preserve list continuation
    if (!wasListItem) {
      if (paraStyle in Word.BuiltInStyleName) {
        if (paragraph.styleBuiltIn !== paraStyle) {
          paragraph.styleBuiltIn = paraStyle as Word.BuiltInStyleName;
        }
      } else {
        if (paragraph.style !== paraStyle) {
          paragraph.style = paraStyle;
        }
      }
      await context.sync();
    }

    // Reload to check if it's still a list item after any style changes
    paragraph.load(["isListItem", "listItemOrNullObject"]);
    await context.sync();

    if (paragraph.isListItem) {
      const listLevelNumber = Number.parseInt(listLevel);
      if (!Number.isNaN(listLevelNumber)) {
        paragraph.listItemOrNullObject.level = listLevelNumber;
      }
    }

    if (textAlign in Word.Alignment) {
      paragraph.alignment = textAlign as Word.Alignment;
    }
    await context.sync();

    paragraph.font.bold = false;
    paragraph.font.italic = false;
    paragraph.font.underline = "None";
    paragraph.font.size = fontSize;

    const fontName = fontFamily.split(",")[0]?.replace(/['"]/g, "").trim();
    if (fontName) {
      paragraph.font.name = fontName;
    }
  } catch (error) {
    console.warn("Error clearing paragraph and applying style", error);
  }
}
