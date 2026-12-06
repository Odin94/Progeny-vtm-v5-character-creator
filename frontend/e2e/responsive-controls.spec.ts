import { expect, test } from "@playwright/test"
import legacyCharacter from "../src/test/jsonExports/v3.json" with { type: "json" }
import { predatorCollection } from "../src/test/fixtures/homebrewPredator"

test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true })

const user = {
    id: "responsive-admin",
    email: "admin@example.test",
    firstName: "Admin",
    isSuperadmin: true,
    actorIsSuperadmin: true,
    nameTagEnabled: false,
    nameTagVisible: false,
    impersonation: { active: false }
}

test("the narrow creator exposes file import from its step drawer", async ({ page }) => {
    await page.route("**/api/auth/me", (route) => route.fulfill({ status: 401, json: {} }))
    await page.goto("/create#clan")
    await page.getByTestId("cookie-banner-close").click()

    const drawer = page.getByRole("button", { name: "Open side bar" })
    await expect(drawer).toBeInViewport({ ratio: 1 })
    await drawer.tap()
    const fileButton = page.getByRole("button", { name: "Load From File", exact: true })
    await expect(fileButton).toBeInViewport({ ratio: 1 })
    const chooserPromise = page.waitForEvent("filechooser")
    await fileButton.tap()
    const chooser = await chooserPromise
    await chooser.setFiles({
        name: "character.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(legacyCharacter))
    })
    const confirm = page.getByRole("dialog").filter({ hasText: "Overwrite Character?" })
    await confirm.getByRole("button", { name: "Overwrite", exact: true }).tap()
    await expect(page.getByTestId("final-character-name")).toHaveText(legacyCharacter.name)
})

test("the Homebrew editor fits a narrow phone and keeps its save control in view", async ({
    page
}) => {
    await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname
        if (path === "/api/auth/me") return route.fulfill({ json: user })
        if (path === "/api/homebrew/collections/night-arts")
            return route.fulfill({ json: predatorCollection })
        return route.fulfill({ json: [] })
    })
    await page.goto("/homebrew/night-arts")
    await page.getByRole("combobox", { name: "Item type", exact: true }).tap()
    await page.getByRole("option", { name: "Loresheet", exact: true }).tap()
    await page.getByRole("button", { name: "Add rule", exact: true }).tap()

    const editor = page.getByRole("dialog", { name: "New Loresheet" })
    await expect(editor).toBeInViewport({ ratio: 0.99 })
    await expect(editor.getByRole("button", { name: "Save loresheet" })).toBeInViewport({
        ratio: 1
    })
    await editor.getByRole("textbox", { name: "Loresheet name" }).fill("The Night Ledger")
    await editor.getByText("Preview", { exact: true }).tap()
    await expect(editor.getByText("The Night Ledger", { exact: true }).first()).toBeVisible()
})

test("compact administration exposes account actions without horizontal scrolling", async ({
    page
}) => {
    await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname
        if (path === "/api/auth/me") return route.fulfill({ json: user })
        if (path === "/api/admin/users") {
            return route.fulfill({
                json: {
                    users: [
                        {
                            id: "responsive-user",
                            email: "user@example.test",
                            firstName: "Alex",
                            isSuperadmin: false,
                            nameTagEnabled: false,
                            nameTagVisible: false
                        }
                    ],
                    page: 1,
                    pageSize: 25,
                    total: 1,
                    totalPages: 1
                }
            })
        }
        return route.fulfill({ json: [] })
    })
    await page.goto("/admin?tab=users")
    const actions = page.getByRole("button", { name: "Actions for Alex" })
    await expect(actions).toBeInViewport({ ratio: 1 })
    await actions.tap()
    const menu = page.getByRole("menu")
    await expect(menu.getByRole("menuitem", { name: "Impersonate", exact: true })).toBeVisible()
    await expect(menu.getByRole("menuitem", { name: "Enable name tag" })).toBeVisible()
    await expect(menu.getByRole("menuitem", { name: "Make superadmin…" })).toBeVisible()
})
