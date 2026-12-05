export async function openCatalogue() {
  const { default: catalogue } = await import("./academy.generated.mjs");
  return catalogue;
}
