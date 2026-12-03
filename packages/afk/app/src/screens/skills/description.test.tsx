import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { screen as skills } from "@/screens/skills";
import type { DescriptionState } from "@/screens/skills/api";
import { agentFolders, appState, editorView } from "@/screens/skills/fixtures";
import { fakeClient } from "@/test/fake-client";
import { renderWithApp } from "@/test/render";

const Screen = skills.Screen;
const MINE = "Plan a change before coding.";

function setup(initial: DescriptionState = { current: "Plans a change." }) {
  let description = initial;
  const client = fakeClient({
    state: () => appState(),
    "agent-folders/state": () => agentFolders,
    "backup/state": () => ({ status: { state: "saved" }, attention: [], unpushed: [] }),
    "skill/editor": input => editorView(String(input.name), { description }),
    "skill/description": input => {
      description = input.reset === true ? { current: "Plans a change." } : { current: String(input.description), pinned: String(input.description), upstream: "Plans a change." };
      return description;
    },
  });
  renderWithApp(<Screen params={new URLSearchParams()} />, { client });
  return client;
}

const descriptionCalls = (client: ReturnType<typeof setup>) => client.calls.filter(call => call.operation === "skill/description").map(call => call.input);

async function openDescription() {
  await userEvent.click(await screen.findByRole("button", { name: "kami" }));
  const panel = screen.getByRole("dialog", { name: "kami" });
  return within(panel).findByRole("region", { name: "Description" });
}

it("saves your own description without asking about updates", async () => {
  const client = setup();
  const section = await openDescription();

  await userEvent.click(within(section).getByRole("button", { name: "Write your own" }));
  const text = within(section).getByRole("textbox", { name: "Description" });
  await userEvent.clear(text);
  await userEvent.type(text, MINE);
  await userEvent.click(within(section).getByRole("button", { name: "Save description" }));

  await waitFor(() => expect(descriptionCalls(client)).toEqual([{ name: "kami", description: MINE }]));
  expect(await within(section).findByText("Yours, kept through updates")).toBeInTheDocument();
  expect(within(section).getByText(MINE)).toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Updates" })).not.toBeInTheDocument();
});

it("shows the repository's new description after an update and keeps yours on request", async () => {
  const client = setup({ current: MINE, pinned: MINE, upstream: "A newer upstream description.", upstreamChanged: true });
  const section = await openDescription();

  expect(within(section).getByText("A newer upstream description.")).toBeInTheDocument();
  await userEvent.click(within(section).getByRole("button", { name: "Keep mine" }));

  await waitFor(() => expect(descriptionCalls(client)).toEqual([{ name: "kami", description: MINE }]));
  await waitFor(() => expect(within(section).queryByText("A newer upstream description.")).not.toBeInTheDocument());
});

it("goes back to the repository's description", async () => {
  const client = setup({ current: MINE, pinned: MINE, upstream: "Plans a change." });
  const section = await openDescription();

  await userEvent.click(within(section).getByRole("button", { name: "Use the repository’s" }));

  await waitFor(() => expect(descriptionCalls(client)).toEqual([{ name: "kami", reset: true }]));
  expect(await within(section).findByText("From the skill’s author")).toBeInTheDocument();
});

it("waits for an unsaved file edit before changing the description", async () => {
  setup();
  const section = await openDescription();
  const panel = screen.getByRole("dialog", { name: "kami" });
  await userEvent.type(await within(panel).findByRole("textbox", { name: "SKILL.md" }), "Draft");

  await userEvent.click(within(section).getByRole("button", { name: "Write your own" }));

  expect(within(section).getByText("Save or revert your file edit before changing the description.")).toBeInTheDocument();
  expect(within(section).queryByRole("textbox", { name: "Description" })).not.toBeInTheDocument();
});
