import { MantineProvider } from "@mantine/core"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { DicePool, resolveDicePool } from "~/character_sheet/components/DisciplinePowerCard"
import { useCharacterSheetStore } from "~/character_sheet/stores/characterSheetStore"
import { useDiceRollModalStore } from "~/character_sheet/stores/diceRollModalStore"
import { getEmptyCharacter } from "~/data/Character"

Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn(() => ({
        matches: false,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
    }))
})
afterEach(() => {
    cleanup()
    useCharacterSheetStore.getState().resetSelectedDicePool()
    useDiceRollModalStore.getState().reset()
})

it.each(["Stamina", "Resolve"])(
    "opens the selected roller with %s + Oblivion and clears stale bonuses",
    (attribute) => {
        const character = getEmptyCharacter()
        useCharacterSheetStore.getState().updateSelectedDicePool({
            skill: "athletics",
            secondAttribute: "strength",
            bloodSurge: true,
            selectedSpecialties: ["Running"],
            selectedMeritFlaws: ["bonus"]
        })
        render(
            <MantineProvider>
                <DicePool dicePool={attribute + " + Oblivion"} character={character} />
            </MantineProvider>
        )
        fireEvent.click(screen.getByRole("button", { name: "Roll " + attribute + " + Oblivion" }))
        expect(useCharacterSheetStore.getState().selectedDicePool).toEqual({
            attribute: attribute.toLowerCase(),
            secondAttribute: null,
            skill: null,
            discipline: "oblivion",
            selectedSpecialties: [],
            bloodSurge: false,
            selectedDisciplinePowers: [],
            selectedMeritFlaws: []
        })
        expect(useDiceRollModalStore.getState()).toMatchObject({
            opened: true,
            activeTab: "selected"
        })
    }
)

it("chooses the highest alternative and leaves unsupported text noninteractive", () => {
    const character = getEmptyCharacter()
    character.attributes.resolve = 4
    expect(resolveDicePool("Wits / Resolve + Auspex", character)).toMatchObject({
        attribute: "resolve",
        discipline: "auspex"
    })
    expect(resolveDicePool("Special + Oblivion", character)).toBeNull()
})

it("keeps picker previews noninteractive", () => {
    render(
        <MantineProvider>
            <DicePool
                dicePool="Resolve + Oblivion"
                character={getEmptyCharacter()}
                interactive={false}
            />
        </MantineProvider>
    )
    expect(screen.queryByRole("button")).toBeNull()
})
