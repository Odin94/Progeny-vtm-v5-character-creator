import { beforeEach, describe, expect, it, vi } from "vitest"
import posthog from "posthog-js"
import {
    identifyPostHogUser,
    removeUtmParametersFromCurrentUrl,
    resetPostHogIdentity,
    trackFeatureGuideNavigationSelected,
    trackFeatureGuideOpened
} from "~/utils/analytics"

vi.mock("posthog-js", () => ({
    default: {
        config: {},
        capture: vi.fn(),
        identify: vi.fn(),
        setIdentity: vi.fn(),
        get_explicit_consent_status: vi.fn(),
        opt_in_capturing: vi.fn(),
        opt_out_capturing: vi.fn(),
        reset: vi.fn()
    }
}))

describe("resetPostHogIdentity", () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it("restores granted consent after resetting identity", () => {
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue("granted")

        resetPostHogIdentity()

        expect(posthog.reset).toHaveBeenCalledOnce()
        expect(posthog.opt_in_capturing).toHaveBeenCalledWith({ captureEventName: false })
        expect(posthog.opt_out_capturing).not.toHaveBeenCalled()
    })

    it("restores denied consent after resetting identity", () => {
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue("denied")

        resetPostHogIdentity()

        expect(posthog.reset).toHaveBeenCalledOnce()
        expect(posthog.opt_out_capturing).toHaveBeenCalledOnce()
        expect(posthog.opt_in_capturing).not.toHaveBeenCalled()
    })

    it("keeps pending consent pending after resetting identity", () => {
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue("pending")

        resetPostHogIdentity()

        expect(posthog.reset).toHaveBeenCalledOnce()
        expect(posthog.opt_in_capturing).not.toHaveBeenCalled()
        expect(posthog.opt_out_capturing).not.toHaveBeenCalled()
    })

    it("captures a feature guide entry point without user data", () => {
        trackFeatureGuideOpened("account-page")

        expect(posthog.capture).toHaveBeenCalledWith("feature_guide_opened", {
            entry_point: "account-page"
        })
    })

    it("captures the selected guide page and optional section", () => {
        trackFeatureGuideNavigationSelected({ page: "character-sheet", section: "rolling-dice" })

        expect(posthog.capture).toHaveBeenCalledWith("feature_guide_navigation_selected", {
            page: "character-sheet",
            section: "rolling-dice"
        })
    })
})

describe("removeUtmParametersFromCurrentUrl", () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/")
    })

    it("removes UTM parameters without affecting the route, other query parameters, or hash", () => {
        window.history.replaceState(
            null,
            "",
            "/features/character-creation?utm_source=reddit&utm_medium=3.4&utm_campaign=vtm&tab=overview#details"
        )

        expect(removeUtmParametersFromCurrentUrl()).toBe(true)

        expect(window.location.pathname).toBe("/features/character-creation")
        expect(window.location.search).toBe("?tab=overview")
        expect(window.location.hash).toBe("#details")
    })

    it("does not update the URL when it has no UTM parameters", () => {
        window.history.replaceState(null, "", "/features/character-creation?tab=overview#details")
        const replaceState = vi.spyOn(window.history, "replaceState")

        expect(removeUtmParametersFromCurrentUrl()).toBe(false)
        expect(replaceState).not.toHaveBeenCalled()
    })
})

describe("identifyPostHogUser", () => {
    beforeEach(() => vi.clearAllMocks())

    it.each(["pending", "denied"] as const)("does not identify with %s consent", (consent) => {
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue(consent)
        identifyPostHogUser({ id: "user-1", email: "test@example.com" })
        expect(posthog.identify).not.toHaveBeenCalled()
    })

    it("identifies after consent is granted", () => {
        const user = { id: "user-1", email: "test@example.com", firstName: "Test", lastName: null }
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue("granted")
        identifyPostHogUser(user)
        expect(posthog.identify).toHaveBeenCalledWith(user.id, {
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName
        })
    })
})

describe("support account identity", () => {
    it("sets verified support identity when identifying a signed-in account", () => {
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue("granted")
        identifyPostHogUser({
            id: "account-1",
            email: "test@example.com",
            supportIdentityHash: "signed-hash"
        })
        expect(posthog.setIdentity).toHaveBeenCalledWith("account-1", "signed-hash")
    })
})

describe("support identity refresh", () => {
    it("does not reset an open conversation when the same account is identified again", () => {
        vi.mocked(posthog.setIdentity).mockClear()
        vi.mocked(posthog.get_explicit_consent_status).mockReturnValue("granted")
        posthog.config.identity_distinct_id = "same-account"
        posthog.config.identity_hash = "same-signature"
        try {
            identifyPostHogUser({
                id: "same-account",
                email: "test@example.com",
                supportIdentityHash: "same-signature"
            })
            expect(posthog.setIdentity).not.toHaveBeenCalled()
            identifyPostHogUser({
                id: "same-account",
                email: "test@example.com",
                supportIdentityHash: "rotated-signature"
            })
            expect(posthog.setIdentity).toHaveBeenCalledWith("same-account", "rotated-signature")
        } finally {
            delete posthog.config.identity_distinct_id
            delete posthog.config.identity_hash
        }
    })
})

it("preserves SDK campaign attribution when cleaning the URL in before_send", async () => {
    const { PostHog } = await vi.importActual<typeof import("posthog-js")>("posthog-js")
    window.history.replaceState(
        null,
        "",
        "/?utm_source=reddit&utm_medium=social&utm_campaign=redesign"
    )
    const captured: Record<string, unknown>[] = []
    const client = new PostHog()
    client.init("phc_test_campaign", {
        api_host: "http://localhost",
        persistence: "memory",
        capture_pageview: false,
        autocapture: false,
        advanced_disable_flags: true,
        disable_external_dependency_loading: true,
        disable_session_recording: true,
        before_send: (event) => {
            if (event?.event === "$pageview") {
                captured.push(event.properties)
                removeUtmParametersFromCurrentUrl()
            }
            return null
        }
    })
    client.capture("$pageview")
    expect(captured).toHaveLength(1)
    expect(captured[0]).toMatchObject({
        utm_source: "reddit",
        utm_medium: "social",
        utm_campaign: "redesign"
    })
    expect(window.location.search).toBe("")
})
