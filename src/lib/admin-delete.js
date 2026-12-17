/**
 * Runs a Prisma delete. Already gone (a second press, another tab) counts as
 * done; anything else is a refusal to show next to the button.
 * @param {Promise<object>} deletion
 * @returns {Promise<{ row: object | null } | { error: string }>}
 */
export async function deleteOrExplain(deletion) {
  try {
    return { row: await deletion };
  } catch (error) {
    if (error?.code === "P2025") return { row: null };
    return { error: "Not deleted: the database refused it. Try again in a moment." };
  }
}
