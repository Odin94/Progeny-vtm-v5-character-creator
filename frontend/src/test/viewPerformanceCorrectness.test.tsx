import { MantineProvider } from "@mantine/core"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import UserProfileSection from "~/pages/sections/UserProfileSection"
import CoterieCharacterSummaryGrid from "~/components/CoterieCharacterSummaryGrid"
import { characterSchema, getEmptyCharacter } from "~/data/Character"
import { getCharacterVitals } from "~/utils/characterVitals"
import { getMeritFlawCustomTextKey } from "~/utils/customText"

Object.defineProperty(window, "matchMedia", {
    value: vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn()
    }))
})
afterEach(cleanup)
it("submits the current local nickname draft and resets cancel/reopen and external edits", () => {
    const save = vi.fn(),
        cancel = vi.fn()
    const props = {
        user: { nickname: "Original", nameTagEnabled: false, nameTagVisible: false },
        isEditingNickname: true,
        setIsEditingNickname: vi.fn(),
        isUpdatingProfile: false,
        redColorValue: "red",
        handleSaveNickname: save,
        handleCancelNickname: cancel,
        handleNameTagToggle: vi.fn()
    }
    const view = (editing: boolean, nickname = "Original") => (
        <MantineProvider>
            <UserProfileSection
                {...props}
                isEditingNickname={editing}
                user={{ ...props.user, nickname }}
            />
        </MantineProvider>
    )
    const { rerender } = render(view(true))
    fireEvent.change(screen.getByPlaceholderText("Enter nickname"), {
        target: { value: "New draft" }
    })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(save).toHaveBeenLastCalledWith("New draft")
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(cancel).toHaveBeenCalledOnce()
    rerender(view(false))
    rerender(view(true))
    expect(screen.getByDisplayValue("Original")).toBeInTheDocument()
    rerender(view(true, "Externally updated"))
    expect(screen.getByDisplayValue("Externally updated")).toBeInTheDocument()
})
it("shows predator specialties and resolved grants on a coterie card", () => {
    const character = getEmptyCharacter()
    character.skills.intimidation = 2
    character.skillSpecialties = [{ skill: "intimidation", name: "Threats" }]
    character.predatorType = {
        name: "Extortionist",
        pickedDiscipline: "dominate",
        pickedSpecialties: [
            { skill: "intimidation", name: "Coercion" },
            { skill: "intimidation", name: "" },
            { skill: "larceny", name: "Security" }
        ],
        pickedMeritsAndFlaws: [
            { name: "Contacts", level: 2, type: "merit", summary: "", excludes: [] },
            { name: "Resources", level: 1, type: "merit", summary: "", excludes: [] },
            { name: "Enemy", level: 2, type: "flaw", summary: "Police", excludes: [] }
        ]
    }
    character.merits = [{ name: "Resources", level: 3, type: "merit", summary: "", excludes: [] }]
    character.customText.meritFlaws[getMeritFlawCustomTextKey(character.merits[0])] = "Trust fund"
    render(
        <MantineProvider>
            <CoterieCharacterSummaryGrid
                members={[
                    {
                        id: "member",
                        characterId: "character",
                        createdAt: "2026-10-03",
                        character: {
                            id: "character",
                            name: "Vampire",
                            data: character,
                            version: 1,
                            createdAt: "2026-10-03",
                            updatedAt: "2026-10-03"
                        }
                    }
                ]}
                vitalsByCharacterId={{}}
            />
        </MantineProvider>
    )
    expect(screen.getByText("Threats, Coercion")).toBeInTheDocument()
    expect(screen.getByText("Security")).toBeInTheDocument()
    expect(screen.getByText("Contacts")).toHaveTextContent("Contacts2")
    expect(screen.getByText("Contacts")).not.toHaveAttribute("tabindex")
    expect(screen.getByText("Enemy")).toHaveAttribute("data-kind", "flaw")
    expect(screen.getByText("Enemy")).toHaveAttribute("tabindex", "0")
    expect(screen.getByText("Resources")).toHaveTextContent("Resources3")
    expect(screen.getByText("Resources")).toHaveAttribute("tabindex", "0")
})

it("updates only the changed dossier while keeping member actions and highlights current", () => {
    const members = ["Alice", "Bob"].map((name) => ({
        id: name,
        characterId: name,
        createdAt: "2026-10-03",
        character: {
            id: name,
            name,
            data: { ...getEmptyCharacter(), name },
            version: 1,
            createdAt: "2026-10-03",
            updatedAt: "2026-10-03"
        }
    }))
    const actions = vi.fn(({ characterId }: { characterId: string }) => (
        <button>Remove {characterId}</button>
    ))
    const view = (hunger: number, highlight?: string, canRemove = true) => (
        <MantineProvider>
            <CoterieCharacterSummaryGrid
                members={members}
                vitalsByCharacterId={{
                    Alice: { ...getCharacterVitals(getEmptyCharacter()), hunger }
                }}
                highlightedCharacterId={highlight}
                renderMemberActions={canRemove ? actions : undefined}
                emptyState={<p>No members</p>}
            />
        </MantineProvider>
    )
    const { rerender } = render(view(1))
    actions.mockClear()
    rerender(view(3))
    expect(screen.getByLabelText("Hunger 3")).toBeInTheDocument()
    expect(actions.mock.calls.map(([member]) => member.characterId)).toEqual(["Alice"])
    expect(screen.getByText("Remove Bob")).toBeInTheDocument()
    rerender(view(3, "Bob", false))
    expect(screen.getByRole("article", { name: "Bob" })).toHaveAttribute("data-highlighted")
    expect(screen.queryByText("Remove Bob")).not.toBeInTheDocument()
})

it("refreshes coterie live vitals without reparsing unchanged members and refreshes replaced members", () => {
    const character = { ...getEmptyCharacter(), name: "Original Vampire" }
    const member = {
        id: "member",
        characterId: "character",
        createdAt: "2026-10-03",
        character: {
            id: "character",
            name: character.name,
            data: character,
            version: 1,
            createdAt: "2026-10-03",
            updatedAt: "2026-10-03"
        }
    }
    const members = [member],
        vitals = getCharacterVitals(character)
    const view = (data = members, hunger = 0) => (
        <MantineProvider>
            <CoterieCharacterSummaryGrid
                members={data}
                vitalsByCharacterId={{ character: { ...vitals, hunger } }}
            />
        </MantineProvider>
    )
    const { rerender } = render(view())
    const parse = vi.spyOn(characterSchema, "parse")
    rerender(view(members, 4))
    expect(screen.getByLabelText("Hunger 4")).toBeInTheDocument()
    expect(parse).not.toHaveBeenCalled()
    rerender(
        view(
            [
                {
                    ...member,
                    character: {
                        ...member.character,
                        data: { ...character, name: "Updated Vampire" }
                    }
                }
            ],
            2
        )
    )
    expect(screen.getByText("Updated Vampire")).toBeInTheDocument()
    expect(screen.getByLabelText("Hunger 2")).toBeInTheDocument()
    expect(parse).toHaveBeenCalledOnce()
    parse.mockRestore()
})
