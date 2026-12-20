import { MantineProvider } from "@mantine/core"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import DisciplinesPicker from "~/generator/components/DisciplinesPicker"
import Final from "~/generator/components/Final"
import { disciplines, type Power } from "~/data/Disciplines"
import { downloadCharacterSheet } from "~/generator/pdfCreator"
import { getBasicTestCharacter } from "./testUtils"

vi.mock("~/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock("~/generator/pdfCreator", () => ({ downloadCharacterSheet: vi.fn() }))

beforeEach(() => {
    class Observer {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", Observer)
    vi.stubGlobal("IntersectionObserver", Observer)
    vi.stubGlobal("matchMedia", () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {}
    }))
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

// Browser translation can replace a React-owned text node with a font element.
const translate = (text: string) => {
    const node = Array.from(screen.getByText(text).childNodes).find(
        (child) => child.nodeValue === text
    )
    if (!node) throw new Error(`Missing text node for ${text}`)
    const translated = document.createElement("font")
    translated.textContent = "Translated"
    node.replaceWith(translated)
}

it("can undo the last power in a discipline after translation", () => {
    const client = new QueryClient()
    const picker = (pickedPowers: Power[]) => (
        <QueryClientProvider client={client}>
            <MantineProvider>
                <DisciplinesPicker
                    character={getBasicTestCharacter()}
                    setCharacter={vi.fn()}
                    nextStep={vi.fn()}
                    pickedPowers={pickedPowers}
                    setPickedPowers={vi.fn()}
                    pickedPredatorTypePower={undefined}
                    setPickedPredatorTypePower={vi.fn()}
                />
            </MantineProvider>
        </QueryClientProvider>
    )
    const { rerender } = render(picker([disciplines.potence.powers[0]]))
    translate("1 picked")
    rerender(picker([]))
    expect(screen.getByTestId("discipline-potence-accordion")).not.toHaveTextContent("Translated")
})

it("can finish a PDF download after translation replaces the progress message", async () => {
    let finish!: () => void
    vi.mocked(downloadCharacterSheet).mockReturnValueOnce(
        new Promise((resolve) => {
            finish = () => resolve({ status: "download_requested" })
        })
    )
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MantineProvider>
                <Final
                    character={getBasicTestCharacter()}
                    setCharacter={vi.fn()}
                    setSelectedStep={vi.fn()}
                    onCharacterReset={vi.fn()}
                />
            </MantineProvider>
        </QueryClientProvider>
    )
    fireEvent.click(screen.getByTestId("final-download-pdf-button"))
    await screen.findByText("Filling in Test Vampire…")
    translate("Filling in Test Vampire…")
    await act(async () => finish())
    expect(screen.getByText("PDF ready")).toBeInTheDocument()
})
