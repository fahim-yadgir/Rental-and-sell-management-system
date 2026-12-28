import * as s from "../db/schema/index.js";
import { AppError } from "../utils/http.js";

// `repo` is a tenant repository, so every query stays inside one shop
export function supportService({ repo, user }) {
  async function ticket(id) {
    const found = await repo.get(s.supportTickets, id);
    if (!found) throw new AppError(404, "NOT_FOUND", "Ticket not found.");
    return found;
  }
  // Every row in this query belongs to the ticket's shop
  const get = async (id) => ({
    ...(await ticket(id)),
    messages: (await repo.list(s.supportMessages, { where: repo.match(s.supportMessages, "ticketId", id), limit: 100 }))
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(({ userId, body, createdAt }) => ({ body, createdAt, mine: userId === user.id })),
  });
  const write = (ticketId, body) => repo.insert(s.supportMessages, { ticketId, userId: user.id, body });

  return {
    get,
    list: ({ limit, offset }) => repo.list(s.supportTickets, { limit, offset }),
    async create({ subject, message }) {
      const made = await repo.insert(s.supportTickets, { subject });
      await write(made.id, message);
      return get(made.id);
    },
    // A new reply from the owner reopens a resolved ticket
    async reply(id, { message }, reopen = false) {
      const found = await ticket(id);
      await write(id, message);
      if (reopen && found.status === "resolved") await repo.update(s.supportTickets, id, { status: "open" });
      return get(id);
    },
    async update(id, values) {
      await ticket(id);
      await repo.update(s.supportTickets, id, values);
      return get(id);
    },
  };
}
