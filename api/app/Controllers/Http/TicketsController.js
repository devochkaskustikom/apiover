"use strict";
 
const Ticket = use("App/Models/Ticket");
const Database = use("Database");
 
class TicketsController {
  async returnTicketsForUser({ auth }) {
    // const tickets = [];
 
    const searchTickets = await Database.table("tickets").where(
      "user_id",
      "=",
      auth.user.id
    );
 
    // searchTickets.forEach(item => tickets.push(item));
 
    // if (searchTickets.length > 0) {
    //   return { error: false, tickets: tickets };
    // } else {
    //   return { error: true, tickets: "У вас нет созданных тикетов " };
    // }
    return searchTickets;
 
  };
 
  async returnTicketsForAdmin() {
    const tickets = [];
 
    const searchTickets = await Database.table("tickets");
 
    searchTickets.forEach(item => tickets.push(item));
 
    return { tickets: tickets };
  }
 
  async create({ request, auth }) {
    // if (request.input("token") != Env.get("SECRET_TOKEN"))
    //   return { error: 403 };
    // console.log('Tickets wOOOrk')
      const { name, description } = request.all();
      //await Ticket.create(
      // console.log('MakeTicket', request.all());
      const ticket = {
        user_id: auth.user.id,
        name: name,
        description: description
      };
      console.dir(ticket)
 
      return { error: false, ticket: ticket };
  }

  async get_ticket({request}) {
    // console.log('get_ticket', request.input("id"));
    const ticket = await  Database.table("tickets").where(
      "id",
      // "=",
      request.input("id"))
      .first();
      // request.input("id"));

    // if (!release) return { error: 404 };

    // const tracks = await Database.table("tracks").where(
    //   "release_id",
    //   "=",
    //   release.id
    // );

    // return { error: false, release: release, tracks: tracks };
    // console.log(ticket);
    return ticket ?? {error: 404};
    
  }
  async get_tickets_user({request}) {
    const tickets = await Database.table("tickets").where()
  }
}
 
module.exports = TicketsController;