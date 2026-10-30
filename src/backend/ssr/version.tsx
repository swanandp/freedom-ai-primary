export const Version = ({ className }: { className: string }) => {
  const packageJson = import.meta.glob("/package.json", { eager: true });
  const versionValue = (packageJson["/package.json"] as { version: string })
    .version;

  return <div className={className}>v{versionValue}</div>;
};
