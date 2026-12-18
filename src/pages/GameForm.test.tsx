import { act, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { organiser, view } from "../test/fixtures.ts";
import { refuse, renderAt } from "../test/render.tsx";

const sent = (
  calls: { method: string; path: string; body: unknown }[],
  method: string,
  path: string,
) => calls.find((call) => call.method === method && call.path === path)?.body;

async function fillThree(user: UserEvent) {
  await user.type(await screen.findByLabelText("Title"), "Solstice Showdown");
  await user.type(screen.getByLabelText("Player 2"), "Hannah");
  await user.type(screen.getByLabelText("Player 3"), "Marcus");
}

describe("creating a game", () => {
  it("sends the form and opens the new game", async () => {
    const { user, calls } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": { id: "new-id" },
    });
    await fillThree(user);
    await user.type(screen.getByLabelText("Note for players"), "Doors at 10.");
    await user.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toBe("/game/new-id"),
    );
    expect(sent(calls, "POST", "/api/games")).toEqual({
      title: "Solstice Showdown",
      plannedDate: null,
      note: "Doors at 10.",
      expansionIds: ["pok", "te"],
      method: "ban_rank",
      setSize: null,
      setsVisible: null,
      seatMode: "random",
      colourMode: "faction",
      speakerMode: "draft",
      playerNames: ["Rachel", "Hannah", "Marcus"],
    });
  });

  it("sends a month", async () => {
    const { user, calls } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": { id: "new-id" },
    });
    await fillThree(user);
    await user.click(screen.getByRole("button", { name: "Month" }));
    await user.click(screen.getByRole("button", { name: /Choose date/ }));
    await user.click(await screen.findByRole("radio", { name: "March" }));
    await user.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() =>
      expect(sent(calls, "POST", "/api/games")).toMatchObject({
        plannedDate: expect.stringMatching(/^\d{4}-03$/),
      }),
    );
  });

  it("lists the date options from least to most decided", async () => {
    renderAt("/games/new", organiser);
    const options = within(
      await screen.findByRole("group", { name: "Date" }),
    ).getAllByRole("button");
    expect(options.map((option) => option.textContent)).toEqual([
      "No date yet",
      "Month",
      "Exact day",
    ]);
  });

  it("sends an exact day", async () => {
    const { user, calls } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": { id: "new-id" },
    });
    await fillThree(user);
    await user.click(screen.getByRole("button", { name: "Exact day" }));
    await user.click(screen.getByRole("button", { name: /Choose date/ }));
    await user.click(await screen.findByRole("gridcell", { name: "15" }));
    await user.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() =>
      expect(sent(calls, "POST", "/api/games")).toMatchObject({
        plannedDate: expect.stringMatching(/^\d{4}-\d{2}-15$/),
      }),
    );
  });

  it("says the game can be changed until the draft starts", async () => {
    renderAt("/games/new", organiser);
    expect(
      await screen.findByText(
        "You can change any of this until you start the draft.",
      ),
    ).toBeTruthy();
  });

  it("offers the settings for choose from a hand only when it is chosen", async () => {
    const { user, calls } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": { id: "new-id" },
    });
    await fillThree(user);
    expect(screen.queryByLabelText("Factions dealt to each player")).toBeNull();
    expect(
      screen.getByRole("radio", {
        name: /The player who got their lowest choice/,
      }),
    ).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: /Choose from a hand/ }));
    expect(
      (
        screen.getByLabelText(
          "Factions dealt to each player",
        ) as HTMLInputElement
      ).value,
    ).toBe("3");
    expect(
      screen.queryByRole("radio", {
        name: /The player who got their lowest choice/,
      }),
    ).toBeNull();
    await user.click(
      screen.getByRole("switch", {
        name: "Players can see the factions dealt to other players",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() =>
      expect(sent(calls, "POST", "/api/games")).toMatchObject({
        method: "dealt_sets",
        setSize: 3,
        setsVisible: false,
        speakerMode: "random",
      }),
    );
  });

  it("holds the number of players to what the expansions allow", async () => {
    const { user, calls } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": { id: "new-id" },
    });
    await fillThree(user);
    await user.click(
      screen.getByRole("checkbox", { name: "Prophecy of Kings" }),
    );
    for (let n = 4; n <= 7; n++) {
      await user.click(screen.getByRole("button", { name: "Add a player" }));
      await user.type(screen.getByLabelText(`Player ${n}`), `Player ${n}`);
    }
    await user.click(screen.getByRole("button", { name: "Create game" }));
    expect(
      screen.getByText("A game of 7 or 8 players requires Prophecy of Kings."),
    ).toBeTruthy();
    expect(sent(calls, "POST", "/api/games")).toBeUndefined();
    await user.click(
      screen.getByRole("checkbox", { name: "Prophecy of Kings" }),
    );
    await user.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() =>
      expect(sent(calls, "POST", "/api/games")).toMatchObject({
        expansionIds: ["pok", "te"],
      }),
    );
  });

  it("starts with Prophecy of Kings and Thunder’s Edge ticked", async () => {
    renderAt("/games/new", organiser);
    expect(
      (
        (await screen.findByRole("checkbox", {
          name: "Prophecy of Kings",
        })) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(
      (
        screen.getByRole("checkbox", {
          name: "Thunder’s Edge",
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(
      (
        screen.getByRole("checkbox", {
          name: /Discordant Stars/,
        }) as HTMLInputElement
      ).checked,
    ).toBe(false);
  });

  it("needs Prophecy of Kings before Discordant Stars can be ticked", async () => {
    const { user } = renderAt("/games/new", organiser);
    const stars = (await screen.findByRole("checkbox", {
      name: /Discordant Stars/,
    })) as HTMLInputElement;
    expect(stars.disabled).toBe(false);
    await user.click(
      screen.getByRole("checkbox", { name: "Prophecy of Kings" }),
    );
    expect(stars.disabled).toBe(true);
    await user.click(
      screen.getByRole("checkbox", { name: "Prophecy of Kings" }),
    );
    await user.click(stars);
    expect(stars.checked).toBe(true);
    await user.click(
      screen.getByRole("checkbox", { name: "Prophecy of Kings" }),
    );
    expect(stars.checked).toBe(false);
  });

  it("fills in the organiser’s name as the first player", async () => {
    renderAt("/games/new", organiser);
    expect(
      ((await screen.findByLabelText("Player 1")) as HTMLInputElement).value,
    ).toBe("Rachel");
    expect((screen.getByLabelText("Player 2") as HTMLInputElement).value).toBe(
      "",
    );
    expect(screen.getByLabelText("Player 2").getAttribute("placeholder")).toBe(
      "Player 2",
    );
  });

  it("names a player left blank by their number", async () => {
    const { user, calls } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": { id: "new-id" },
    });
    await user.type(await screen.findByLabelText("Title"), "Solstice Showdown");
    await user.type(screen.getByLabelText("Player 3"), "  ");
    await user.click(screen.getByRole("button", { name: "Create game" }));
    await waitFor(() =>
      expect(sent(calls, "POST", "/api/games")).toMatchObject({
        playerNames: ["Rachel", "Player 2", "Player 3"],
      }),
    );
  });

  it("checks the form before sending it, and says what is wrong beside each field", async () => {
    const { user, calls } = renderAt("/games/new", organiser);
    await user.type(await screen.findByLabelText("Player 2"), "x".repeat(41));
    await user.click(screen.getByRole("button", { name: "Create game" }));
    expect(screen.getByText("Enter a title.")).toBeTruthy();
    expect(
      screen.getAllByText("A name can be at most 40 characters."),
    ).toHaveLength(1);
    expect(screen.getByLabelText("Player 2").getAttribute("aria-invalid")).toBe(
      "true",
    );
    expect(
      screen.getByLabelText("Player 1").getAttribute("aria-invalid"),
    ).not.toBe("true");
    expect(sent(calls, "POST", "/api/games")).toBeUndefined();
  });

  it("shows a refused number of dealt factions beside that field", async () => {
    const { user } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": () =>
        refuse(400, "Each player can be dealt 2 to 5 factions.", "setSize"),
    });
    await fillThree(user);
    await user.click(screen.getByRole("radio", { name: /Choose from a hand/ }));
    await user.click(screen.getByRole("button", { name: "Create game" }));
    expect(
      await screen.findByText("Each player can be dealt 2 to 5 factions."),
    ).toBeTruthy();
    expect(
      screen
        .getByLabelText("Factions dealt to each player")
        .getAttribute("aria-invalid"),
    ).toBe("true");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not ask whether the organiser is playing", async () => {
    renderAt("/games/new", organiser);
    await screen.findByLabelText("Player 1");
    expect(
      screen.queryByRole("checkbox", { name: "I am playing in this game" }),
    ).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Playing as" })).toBeNull();
  });

  it("does not keep the lowest-choice speaker once choose from a hand has been picked", async () => {
    const { user } = renderAt("/games/new", organiser);
    await fillThree(user);
    await user.click(screen.getByRole("radio", { name: /Choose from a hand/ }));
    await user.click(screen.getByRole("radio", { name: /Ban and rank/ }));
    expect(
      (
        screen.getByRole("radio", {
          name: /Chosen at random/,
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
  });

  it("waits for the sign-in check before showing the form, and says when it fails", async () => {
    let working = false;
    const { user } = renderAt("/games/new", {
      "GET /api/auth/me": () =>
        working
          ? organiser["GET /api/auth/me"]
          : refuse(500, "Something went wrong."),
    });
    expect(await screen.findByText("Something went wrong.")).toBeTruthy();
    expect(screen.queryByLabelText("Title")).toBeNull();
    working = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Title")).toBeTruthy();
  });

  it("shows what the server refuses beside its field, or under the form", async () => {
    let attempt = 0;
    const refusals = [
      refuse(400, "A title can be at most 100 characters.", "title"),
      refuse(409, "You can have 50 games at once. Delete one to make room."),
    ];
    const { user } = renderAt("/games/new", {
      ...organiser,
      "POST /api/games": () => refusals[attempt++],
    });
    await fillThree(user);
    await user.click(screen.getByRole("button", { name: "Create game" }));
    expect(
      await screen.findByText("A title can be at most 100 characters."),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Create game" }));
    expect(
      await screen.findByText(
        "You can have 50 games at once. Delete one to make room.",
      ),
    ).toBeTruthy();
  });

  it("sends someone who is not signed in to the homepage", async () => {
    renderAt("/games/new");
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toBe("/"),
    );
  });
});

describe("changing a game before the draft starts", () => {
  const game = view({
    isOrganiser: true,
    note: "Doors at 10.",
    me: null,
    players: view().players.slice(0, 4),
  });

  it("fills the form from the game and saves it in one request", async () => {
    const { user, calls } = renderAt("/game/g1/edit", {
      ...organiser,
      "GET /api/games/g1": game,
      "PUT /api/games/g1": game,
    });
    expect(
      ((await screen.findByLabelText("Title")) as HTMLInputElement).value,
    ).toBe("Solstice Showdown");
    expect(
      (
        screen.getByRole("checkbox", {
          name: "Prophecy of Kings",
        }) as HTMLInputElement
      ).checked,
    ).toBe(true);
    await user.clear(screen.getByLabelText("Player 2"));
    await user.type(screen.getByLabelText("Player 2"), "Marc");
    await user.click(screen.getByRole("button", { name: "Remove player 4" }));
    await user.click(screen.getByRole("button", { name: "Add a player" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toBe("/game/g1"),
    );
    expect(sent(calls, "PUT", "/api/games/g1")).toEqual({
      title: "Solstice Showdown",
      plannedDate: "2027-01-16",
      note: "Doors at 10.",
      expansionIds: ["pok"],
      method: "ban_rank",
      setSize: null,
      setsVisible: null,
      seatMode: "random",
      colourMode: "faction",
      speakerMode: "draft",
      players: [
        { id: "p1", name: "Hannah" },
        { id: "p2", name: "Marc" },
        { id: "p3", name: "Priya" },
        { id: null, name: "Player 4" },
      ],
    });
  });

  it("says the form is closed once the draft has started", async () => {
    renderAt("/game/g1/edit", {
      ...organiser,
      "GET /api/games/g1": { ...game, stage: "banning" },
    });
    expect(
      await screen.findByText(
        "The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.",
      ),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Back to the game" })
        .getAttribute("href"),
    ).toBe("/game/g1");
    expect(screen.queryByLabelText("Title")).toBeNull();
  });

  it("fetches the game again when saving is refused because it changed, and shows the new values", async () => {
    let fetched = 0;
    const changed = {
      ...game,
      title: "Midwinter Showdown",
      stage: "setting_up" as const,
    };
    const { user, calls } = renderAt("/game/g1/edit", {
      ...organiser,
      "GET /api/games/g1": () => (fetched++ === 0 ? game : changed),
      "PUT /api/games/g1": refuse(
        409,
        "Someone else changed this game. Check the changes and save again.",
      ),
    });
    await user.type(await screen.findByLabelText("Title"), " Two");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(
      await screen.findByText(
        "Someone else changed this game. Check the changes and save again.",
      ),
    ).toBeTruthy();
    await waitFor(() =>
      expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
        "Midwinter Showdown",
      ),
    );
    expect(
      calls.filter(
        (call) => call.method === "GET" && call.path === "/api/games/g1",
      ),
    ).toHaveLength(2);
  });

  it("shows the closed message when the refetched game has started", async () => {
    let fetched = 0;
    const { user } = renderAt("/game/g1/edit", {
      ...organiser,
      "GET /api/games/g1": () =>
        fetched++ === 0 ? game : { ...game, stage: "banning" },
      "PUT /api/games/g1": refuse(409, "The draft has already started."),
    });
    await user.click(
      await screen.findByRole("button", { name: "Save changes" }),
    );
    expect(
      await screen.findByText(
        "The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.",
      ),
    ).toBeTruthy();
  });

  it("tells someone who is not the organiser that only the organiser can change the game", async () => {
    renderAt("/game/g1/edit", {
      ...organiser,
      "GET /api/games/g1": { ...game, isOrganiser: false },
    });
    expect(
      await screen.findByText("Only the organiser can change this game."),
    ).toBeTruthy();
    expect(
      screen.queryByText(
        "The draft has started, so the settings can no longer be changed. Players can still be added, removed or replaced on the game page.",
      ),
    ).toBeNull();
    expect(screen.queryByLabelText("Title")).toBeNull();
  });

  it("sends someone who is not signed in to the homepage", async () => {
    renderAt("/game/g1/edit", {
      "GET /api/games/g1": { ...game, isOrganiser: false },
    });
    await waitFor(() =>
      expect(screen.getByTestId("where").textContent).toBe("/"),
    );
  });

  it("keeps the form and what was typed when a background fetch fails", async () => {
    let fetched = 0;
    const { user, client } = renderAt("/game/g1/edit", {
      ...organiser,
      "GET /api/games/g1": () =>
        fetched++ === 0 ? game : refuse(500, "Something went wrong."),
    });
    await user.type(await screen.findByLabelText("Title"), " Two");
    await act(() => client.invalidateQueries({ queryKey: ["game", "g1"] }));
    await waitFor(() => expect(fetched).toBe(2));
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
      "Solstice Showdown Two",
    );
  });
});
