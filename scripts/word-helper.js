// Clear document id from the settings
Word.run(async (context) => {
  const settings = context.document.settings;
  settings.load("items");
  await context.sync();

  // Remove the FreedomAI document ID, including the pre-rename key
  for (const item of settings.items) {
    if (
      item.key === "freedomai-document-id" ||
      item.key === "lucio-document-id"
    ) {
      item.delete();
    }
  }
  await context.sync();
});
