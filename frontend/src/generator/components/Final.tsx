import { t } from "@lingui/core/macro"
import { Trans } from "@lingui/react/macro"
import { downloadVttCharacter, type VttDownloadFormat } from "../vttDownloads"
import { useDisclosure } from "@mantine/hooks"
import {
    IconAlertCircle,
    IconBook,
    IconCheck,
    IconChevronRight,
    IconCloud,
    IconCoffee,
    IconCookie,
    IconDownload,
    IconFileText,
    IconHeart,
    IconHeartFilled,
    IconHelpHexagon,
    IconMessageCircle,
    IconQuestionMark,
    IconTrash,
    IconUserPlus
} from "@tabler/icons-react"
import { useAuth } from "../../hooks/useAuth"
import { Alert, Button, Popover, ScrollArea } from "@mantine/core"
import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type MouseEvent,
    type ReactNode
} from "react"
import ErrorDetails from "~/components/ErrorDetails"
import { CONTACT_LINKS } from "~/constants/contactLinks"
import ResetModal from "../../components/ResetModal"
import { Character } from "../../data/Character"
import { clans } from "../../data/Clans"
import type { ClanName } from "../../data/NameSchemas"
import {
    openSupportConversation,
    showSupportUnavailableNotification
} from "../../utils/supportConversations"
import { GeneratorStepId } from "../steps"
import { downloadJson } from "../utils"
import { openCookiePreferences } from "~/utils/cookiePreferences"
import { trackFeatureGuideOpened } from "~/utils/analytics"
import { useAnalyticsConsent } from "~/hooks/useAnalyticsConsent"
import { motion, useReducedMotion } from "framer-motion"
import { BrandMark, IconButton, Ornament, Panel, SectionHeader } from "~/components/ui"
import { motion as motionTokens } from "~/theme/tokens"
import {
    generatorScrollableAreaStyle,
    generatorScrollableContentStyle,
    generatorScrollableShellStyle
} from "./sharedGeneratorScrollableLayout"
import { nightfallScrollAreaStyles, nightfallScrollbarSize } from "./sharedScrollAreaStyles"
import { Dots } from "./generatorCardParts"
import classes from "./Final.module.css"

type FinalProps = {
    character: Character
    setCharacter: (character: Character) => void
    setSelectedStep: (step: GeneratorStepId) => void
    onCharacterReset: () => void
}

type PdfStage = "idle" | "loading" | "filling" | "done"
type ExportKey = "foundry" | "inconnu" | "inconnu-commands"

const DONE_FLASH_MS = 2600

const ordinal = (value: number) => {
    const mod100 = value % 100
    if (mod100 >= 11 && mod100 <= 13) return `${value}th`
    return `${value}${{ 1: "st", 2: "nd", 3: "rd" }[value % 10] ?? "th"}`
}

const Final = ({ character, setCharacter, setSelectedStep, onCharacterReset }: FinalProps) => {
    const [downloadError, setDownloadError] = useState<Error | undefined>()
    const [resetModalOpened, { open: openResetModal, close: closeResetModal }] =
        useDisclosure(false)
    const [pdfStage, setPdfStage] = useState<PdfStage>("idle")
    const [jsonDone, setJsonDone] = useState(false)
    const hasAnalyticsConsent = useAnalyticsConsent()
    const { isAuthenticated, signIn, isLoading: authLoading } = useAuth()
    const shouldReduceMotion = useReducedMotion()
    const timers = useRef<number[]>([])

    useEffect(() => {
        const pending = timers.current
        return () => pending.forEach((id) => window.clearTimeout(id))
    }, [])
    const later = (fn: () => void) => {
        timers.current.push(window.setTimeout(fn, DONE_FLASH_MS))
    }

    const charName = character.name?.trim() || ""
    const displayTitle = charName || t`Your Kindred Awaits`
    const clanLogo = character.clan ? clans[character.clan as ClanName]?.logo : undefined
    const clanName = character.homebrewClan?.name ?? character.clan
    const sireName = character.sire?.trim()
    const lineage = [
        clanName || null,
        character.generation ? `${ordinal(character.generation)} generation` : null,
        character.predatorType.name || null,
        sireName ? t`Childe of ${sireName}` : null
    ].filter((part): part is string => Boolean(part))

    const reveal = (delay: number) => ({
        initial: { opacity: 0, transform: shouldReduceMotion ? "none" : "translateY(10px)" },
        animate: { opacity: 1, transform: "none" },
        transition: {
            duration: shouldReduceMotion ? 0.14 : 0.26,
            delay: shouldReduceMotion ? 0 : delay,
            ease: motionTokens.curve.out
        }
    })

    const handleCharacterSheet = () => {
        // A pushState followed by reload starts the router's lazy imports and
        // immediately cancels them, triggering Vite's preload recovery.
        window.location.assign("/sheet")
    }

    const handleOpenFeatures = () => {
        trackFeatureGuideOpened("character-creation-complete")
        window.location.assign("/features")
    }

    const handleDownloadPDF = async () => {
        if (pdfStage === "loading" || pdfStage === "filling") return
        setPdfStage("loading")
        try {
            const { downloadCharacterSheet } = await import("../pdfCreator")
            setPdfStage("filling")
            await downloadCharacterSheet(character, "generator")
            setPdfStage("done")
            later(() => setPdfStage("idle"))
        } catch (e) {
            console.error(e)
            setDownloadError(e as Error)
            setPdfStage("idle")
        }
    }

    const handleDownloadJSON = () => {
        downloadJson(character, undefined, "generator")
            .then(() => {
                setJsonDone(true)
                later(() => setJsonDone(false))
            })
            .catch((e) => {
                console.error(e)
                setDownloadError(e as Error)
            })
    }

    const handleOpenSupport = async () => {
        const result = await openSupportConversation("character-creation-complete")
        if (result === "unavailable") {
            showSupportUnavailableNotification()
        }
    }

    const pdfBusy = pdfStage === "loading" || pdfStage === "filling"
    const pdfDescription: ReactNode =
        pdfStage === "loading" ? (
            <>
                <Dots filled={1} total={2} />
                <span key="loading">{t`Loading the sheet…`}</span>
            </>
        ) : pdfStage === "filling" ? (
            <>
                <Dots filled={2} total={2} />
                <span key="filling">
                    {charName ? t`Filling in ${charName}…` : t`Filling in your character…`}
                </span>
            </>
        ) : pdfStage === "done" ? (
            t`PDF ready`
        ) : (
            t`Print-ready character sheet`
        )

    return (
        <div style={generatorScrollableShellStyle}>
            <ScrollArea
                style={generatorScrollableAreaStyle}
                w="100%"
                px={20}
                pt={4}
                pb={8}
                type="always"
                scrollbarSize={nightfallScrollbarSize}
                styles={nightfallScrollAreaStyles}
            >
                <div style={generatorScrollableContentStyle}>
                    <div className={classes.page}>
                        <motion.header className={classes.hero} {...reveal(0)}>
                            <span className="pg-eyebrow">{t`Character complete`}</span>
                            <span className={classes.sigil} aria-hidden="true">
                                {clanLogo ? (
                                    <span
                                        className={classes.sigilMark}
                                        style={{ ["--sigil" as string]: `url("${clanLogo}")` }}
                                    />
                                ) : (
                                    <BrandMark size={40} />
                                )}
                            </span>
                            <h2 data-testid="final-character-name" className={classes.name}>
                                {displayTitle}
                            </h2>
                            <Ornament className={classes.ornament} />
                            {lineage.length > 0 ? (
                                <p className={classes.lineage}>
                                    {lineage.map((part) => (
                                        <span key={part}>{part}</span>
                                    ))}
                                </p>
                            ) : null}
                            <p className={classes.saved}>
                                <IconCheck size={14} stroke={2.2} />
                                {t`Saved in this browser.`}
                            </p>
                        </motion.header>

                        <motion.div className={classes.groups} {...reveal(0.06)}>
                            <section className={classes.group}>
                                <SectionHeader title={t`Take it to the table`} />
                                <ActionCard
                                    primary
                                    icon={<IconBook size={20} stroke={1.7} />}
                                    label={t`Character Sheet`}
                                    description={t`Play this character right away`}
                                    onClick={handleCharacterSheet}
                                />
                                <ActionCard
                                    testId="final-download-pdf-button"
                                    icon={
                                        pdfStage === "done" ? (
                                            <IconCheck size={20} stroke={2} />
                                        ) : (
                                            <IconFileText size={20} stroke={1.7} />
                                        )
                                    }
                                    label={t`Download PDF`}
                                    description={pdfDescription}
                                    state={pdfStage === "done" ? "done" : undefined}
                                    busy={pdfBusy}
                                    onClick={handleDownloadPDF}
                                />
                                <ActionCard
                                    icon={
                                        jsonDone ? (
                                            <IconCheck size={20} stroke={2} />
                                        ) : (
                                            <IconDownload size={20} stroke={1.7} />
                                        )
                                    }
                                    label={t`Save File`}
                                    description={
                                        jsonDone
                                            ? t`Save file ready`
                                            : t`JSON save file to load later`
                                    }
                                    state={jsonDone ? "done" : undefined}
                                    onClick={handleDownloadJSON}
                                />
                            </section>

                            <section className={classes.group}>
                                <SectionHeader title={t`Export to other tools`} />
                                <ExportList
                                    character={character}
                                    setDownloadError={setDownloadError}
                                />
                            </section>
                        </motion.div>

                        {downloadError ? (
                            <Alert
                                icon={<IconAlertCircle size="1rem" />}
                                color="red"
                                title={t`The download didn't work`}
                                withCloseButton
                                onClose={() => setDownloadError(undefined)}
                            >
                                <ErrorDetails error={downloadError} />
                            </Alert>
                        ) : null}

                        {!authLoading && !isAuthenticated ? (
                            <motion.div {...reveal(0.18)}>
                                <Panel tone="raised" p="lg">
                                    <div className={classes.account}>
                                        <span className={classes.accountIcon} aria-hidden="true">
                                            <IconCloud size={22} stroke={1.6} />
                                        </span>
                                        <div>
                                            <p className={classes.accountTitle}>
                                                {t`Create a free account`}
                                            </p>
                                            <ul className={classes.accountList}>
                                                <li>{t`Manage multiple characters in the cloud`}</li>
                                                <li>{t`Run play sessions online`}</li>
                                                <li>{t`Share your characters with your friends`}</li>
                                            </ul>
                                        </div>
                                        <Button
                                            variant="light"
                                            color="gold"
                                            leftSection={<IconUserPlus size={16} stroke={1.8} />}
                                            onClick={signIn}
                                        >
                                            {t`Create Account`}
                                        </Button>
                                    </div>
                                </Panel>
                            </motion.div>
                        ) : null}

                        <div className={classes.secondaryRow}>
                            <Button
                                variant="default"
                                leftSection={<IconHelpHexagon size={16} stroke={1.7} />}
                                onClick={handleOpenFeatures}
                            >
                                {t`Feature Guide`}
                            </Button>
                            {hasAnalyticsConsent ? (
                                <Button
                                    variant="default"
                                    leftSection={<IconMessageCircle size={16} stroke={1.7} />}
                                    onClick={handleOpenSupport}
                                >
                                    {t`Feedback & support`}
                                </Button>
                            ) : (
                                <Button
                                    variant="default"
                                    leftSection={<IconCookie size={16} stroke={1.7} />}
                                    onClick={openCookiePreferences}
                                >
                                    {t`Cookie preferences`}
                                </Button>
                            )}
                            <Button
                                variant="subtle"
                                color="red"
                                leftSection={<IconTrash size={15} stroke={1.7} />}
                                onClick={openResetModal}
                            >
                                {t`Reset character`}
                            </Button>
                        </div>

                        <footer className={classes.footer}>
                            <KoFiLink />
                            <p className={classes.social}>
                                Feedback or ideas? Find Odin on{" "}
                                <a
                                    href={CONTACT_LINKS.reddit.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Reddit
                                </a>
                                {", "}
                                <a
                                    href={CONTACT_LINKS.bluesky.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Bluesky
                                </a>
                                {" or "}
                                <a
                                    href={CONTACT_LINKS.github.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    GitHub
                                </a>
                            </p>
                            <p className={classes.note}>
                                You may need to refresh your browser to trigger multiple downloads.
                            </p>
                        </footer>
                    </div>
                </div>
            </ScrollArea>

            <ResetModal
                onCharacterReset={onCharacterReset}
                setCharacter={setCharacter}
                setSelectedStep={setSelectedStep}
                resetModalOpened={resetModalOpened}
                closeResetModal={closeResetModal}
            />
        </div>
    )
}

const heartFountainDuration = 1000
// Horizontal drift, peak height, rotation, size, and launch delay for each heart.
const heartTrajectories = [
    [-112, -76, -34, 15, 70],
    [-96, -123, -22, 12, 0],
    [-76, -93, -20, 20, 45],
    [-63, -147, -32, 13, 80],
    [-49, -105, 13, 11, 140],
    [-35, -159, -13, 18, 30],
    [-16, -117, -23, 12, 100],
    [6, -171, 8, 17, 0],
    [22, -124, 26, 13, 145],
    [38, -153, 17, 20, 40],
    [54, -90, -11, 12, 95],
    [69, -135, 32, 15, 80],
    [86, -99, 23, 18, 20],
    [108, -77, 33, 14, 110]
] as const

function KoFiLink() {
    const [showFountain, setShowFountain] = useState(false)
    const navigationTimer = useRef<number | undefined>(undefined)

    useEffect(() => () => window.clearTimeout(navigationTimer.current), [])

    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
        if (
            event.defaultPrevented ||
            !event.isTrusted ||
            event.detail === 0 ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return
        }

        event.preventDefault()
        if (navigationTimer.current !== undefined) return

        const link = event.currentTarget
        setShowFountain(true)
        navigationTimer.current = window.setTimeout(() => {
            navigationTimer.current = undefined
            setShowFountain(false)
            // Same-tab anchor navigation also works after the click's user activation expires.
            link.click()
        }, heartFountainDuration)
    }

    return (
        <a
            href={CONTACT_LINKS.kofi.href}
            rel="noopener noreferrer"
            className={classes.kofi}
            onClick={handleClick}
        >
            <IconCoffee size={20} className={classes.kofiCoffee} aria-hidden="true" />
            <span>
                <span className={classes.kofiTitle}>Support on Ko-Fi</span>
                <span className={classes.kofiSub}>Help keep Progeny growing</span>
            </span>
            <IconHeart size={16} className={classes.kofiHeart} aria-hidden="true" />
            {showFountain ? (
                <span
                    className={classes.heartFountain}
                    data-testid="kofi-heart-fountain"
                    aria-hidden="true"
                    style={
                        {
                            "--heart-fountain-duration": `${heartFountainDuration}ms`
                        } as CSSProperties
                    }
                >
                    {heartTrajectories.map(([drift, peak, rotation, size, delay]) => (
                        <IconHeartFilled
                            key={drift}
                            size={size}
                            className={classes.heartParticle}
                            focusable="false"
                            style={
                                {
                                    "--heart-drift": `${drift}px`,
                                    "--heart-peak": `${peak}px`,
                                    "--heart-rotation": `${rotation}deg`,
                                    "--heart-delay": `${delay}ms`
                                } as CSSProperties
                            }
                        />
                    ))}
                </span>
            ) : null}
        </a>
    )
}

function ActionCard({
    icon,
    label,
    description,
    onClick,
    testId,
    primary,
    busy,
    state
}: {
    icon: ReactNode
    label: string
    description: ReactNode
    onClick?: () => void
    testId?: string
    primary?: boolean
    busy?: boolean
    state?: "done"
}) {
    return (
        <button
            type="button"
            className={classes.action}
            data-testid={testId}
            data-primary={primary || undefined}
            data-state={state}
            aria-busy={busy || undefined}
            disabled={busy}
            onClick={onClick}
        >
            <span className={classes.actionIcon} aria-hidden="true">
                {icon}
            </span>
            <span className={classes.actionText}>
                <span className={classes.actionLabel}>{label}</span>
                <span className={classes.actionDescription} aria-live="polite">
                    {description}
                </span>
            </span>
            <IconChevronRight className={classes.actionArrow} size={18} stroke={1.8} />
        </button>
    )
}

function ExportList({
    character,
    setDownloadError
}: {
    character: Character
    setDownloadError: (e: Error | undefined) => void
}) {
    const [busy, setBusy] = useState<ExportKey | null>(null)
    const [done, setDone] = useState<ExportKey | null>(null)
    const doneTimer = useRef<number | undefined>(undefined)

    useEffect(() => () => window.clearTimeout(doneTimer.current), [])

    const run = async (key: ExportKey, task: () => Promise<void>) => {
        setBusy(key)
        try {
            await task()
            setDone(key)
            window.clearTimeout(doneTimer.current)
            doneTimer.current = window.setTimeout(() => setDone(null), DONE_FLASH_MS)
        } catch (e) {
            console.error(e)
            setDownloadError(e as Error)
        } finally {
            setBusy(null)
        }
    }

    const exportVtt = (key: ExportKey, format: VttDownloadFormat) =>
        run(key, () => downloadVttCharacter(character, format, "generator"))

    const downloadButton = (key: ExportKey, name: string, onClick: () => void) => (
        <Button
            size="xs"
            variant={done === key ? "light" : "default"}
            color={done === key ? "green" : undefined}
            loading={busy === key}
            disabled={busy !== null && busy !== key}
            leftSection={
                done === key ? <IconCheck size={14} stroke={2} /> : <IconDownload size={14} />
            }
            aria-label={`Download ${name}`}
            onClick={onClick}
        >
            {done === key ? "Done" : "Download"}
        </Button>
    )

    return (
        <div className={classes.exportList}>
            <div className={classes.exportRow}>
                <div className={classes.exportText}>
                    <span className={classes.exportName}>
                        <a
                            href="https://foundryvtt.com/packages/vtm5e"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Foundry VTT (WoD5E)
                        </a>
                        <Popover position="bottom" width={260} withArrow shadow="md">
                            <Popover.Target>
                                <IconButton
                                    size="sm"
                                    label="How to import into Foundry"
                                    icon={<IconQuestionMark size={14} stroke={2} />}
                                />
                            </Popover.Target>
                            <Popover.Dropdown>
                                <ol className={classes.steps}>
                                    <li>Export to JSON</li>
                                    <li>Create Vampire character in Foundry</li>
                                    <li>Right click that character in &quot;Actors&quot;</li>
                                    <li>Select &quot;Import Data&quot; and upload JSON</li>
                                </ol>
                            </Popover.Dropdown>
                        </Popover>
                    </span>
                    <span className={classes.exportDescription}>
                        JSON file for the WoD5E Foundry module
                    </span>
                </div>
                {downloadButton("foundry", "Foundry VTT JSON", () =>
                    exportVtt("foundry", "foundry-json")
                )}
            </div>

            <div className={classes.exportRow}>
                <div className={classes.exportText}>
                    <span className={classes.exportName}>
                        <a
                            href="https://docs.inconnu.app"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Inconnu (Discord Bot)
                        </a>
                        <Popover
                            position="bottom"
                            width={260}
                            withArrow
                            shadow="md"
                            trapFocus
                            returnFocus
                        >
                            <Popover.Target>
                                <IconButton
                                    size="sm"
                                    label={t`How to import into Inconnu`}
                                    icon={<IconQuestionMark size={14} stroke={2} />}
                                />
                            </Popover.Target>
                            <Popover.Dropdown>
                                <ol className={classes.steps} tabIndex={-1} data-autofocus>
                                    <li>
                                        <Trans>Download the Inconnu JSON file.</Trans>
                                    </li>
                                    <li>
                                        <Trans>
                                            Run <code>/character import</code> in Discord.
                                        </Trans>
                                    </li>
                                    <li>
                                        <Trans>
                                            Choose <strong>Progeny</strong> for <code>source</code>,
                                            attach the JSON under <code>file</code>, and submit.
                                        </Trans>
                                    </li>
                                </ol>
                            </Popover.Dropdown>
                        </Popover>
                    </span>
                    <span className={classes.exportDescription}>
                        For the Inconnu Discord character manager
                    </span>
                </div>
                {downloadButton("inconnu", "Inconnu JSON", () =>
                    exportVtt("inconnu", "inconnu-json")
                )}
            </div>

            <div className={classes.exportRow}>
                <div className={classes.exportText}>
                    <span className={classes.exportName}>Inconnu Discord Commands</span>
                    <span className={classes.exportDescription}>
                        Setup commands to run after /character wizard
                    </span>
                </div>
                {downloadButton("inconnu-commands", "Inconnu Discord commands", () =>
                    exportVtt("inconnu-commands", "inconnu-commands")
                )}
            </div>
        </div>
    )
}

export default Final
