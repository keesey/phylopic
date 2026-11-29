import type { JWT } from "@phylopic/source-models"
import {
    type EmailAddress,
    isEmailAddress,
    isUUID,
    isUUIDv4,
    type UUID,
    ValidationFaultCollector,
} from "@phylopic/utils"
import axios from "axios"
import type { GetServerSideProps, NextPage } from "next"
import Link from "next/link"
import { useRouter } from "next/router"
import { type FC, type ReactNode, useCallback, useContext, useEffect, useMemo } from "react"
import useSWRMutation from "swr/mutation"
import AuthContext from "~/auth/AuthContext"
import fetchJWT from "~/fetchers/fetchJWT"
import PageLayout from "~/pages/PageLayout"
import ErrorState from "~/screens/ErrorState"
import LoadingState from "~/screens/LoadingState"
import Dialogue from "~/ui/Dialogue"
import { ICON_ARROW_RIGHT } from "~/ui/ICON_SYMBOLS"
import Speech from "~/ui/Speech"
import UserButton from "~/ui/UserButton"
import UserOptions from "~/ui/UserOptions"

export interface Props {
    email: EmailAddress
    jti: UUID
}

const Page: NextPage<Props> = ({ email, jti }) => (
    <PageLayout
        seo={{
            noindex: true,
            title: "PhyloPic: Authorization",
        }}
    >
        <Content email={email} jti={jti} />
    </PageLayout>
)

export default Page

const getAuthorizeErrorContent = (error: unknown): ReactNode => {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    switch (status) {
        case 404:
            return (
                <>
                    <p>This authorization link is invalid or has already been used.</p>
                    <p>
                        Please check the link in your email, or{" "}
                        <Link href="/">request another authorization email</Link>.
                    </p>
                </>
            )
        case 410:
            return (
                <>
                    <p>This authorization link has expired.</p>
                    <p>
                        Please <Link href="/">request another authorization email</Link>.
                    </p>
                </>
            )
        case 500:
            return (
                <>
                    <p>An unexpected error occurred.</p>
                    <p>Please try again later.</p>
                </>
            )
        default:
            return (
                <>
                    <p>Please check the link in your email.</p>
                    <p>
                        If the link expired, you will need to <Link href="/">request another</Link>.
                    </p>
                </>
            )
    }
}

const Content: FC<Props> = ({ email, jti }) => {
    const [, setToken] = useContext(AuthContext) ?? []
    const url = useMemo(
        () =>
            isEmailAddress(email) && isUUID(jti)
                ? `/api/authorize/${encodeURIComponent(email)}/${encodeURIComponent(jti)}`
                : null,
        [email, jti],
    )
    const { data, error, isMutating, trigger } = useSWRMutation<JWT>(url, fetchJWT)
    const router = useRouter()
    useEffect(() => {
        if (data) {
            setToken?.(data)
            router.push("/")
        }
    }, [data, router, setToken])
    const handleSignInButtonClick = useCallback(() => {
        trigger().catch(() => undefined)
    }, [trigger])
    if (error) {
        return <ErrorState>{getAuthorizeErrorContent(error)}</ErrorState>
    }
    if (data) {
        return <LoadingState>Authorizing…</LoadingState>
    }
    if (isMutating) {
        return <LoadingState>Verifying…</LoadingState>
    }
    if (!url) {
        return <ErrorState>{getAuthorizeErrorContent(undefined)}</ErrorState>
    }
    return (
        <Dialogue>
            <Speech mode="system">
                <p>
                    Welcome, <strong>{email}</strong>! Ready to start uploading silhouettes?
                </p>
            </Speech>
            <UserOptions>
                <UserButton icon={ICON_ARROW_RIGHT} onClick={handleSignInButtonClick}>
                    Sign me in.
                </UserButton>
            </UserOptions>
        </Dialogue>
    )
}

export const getServerSideProps: GetServerSideProps<Props> = async context => {
    const { email, jti } = context.params ?? {}
    const faultCollector = new ValidationFaultCollector()
    if (!isEmailAddress(email, faultCollector.sub("email")) || !isUUIDv4(jti, faultCollector.sub("jti"))) {
        console.warn(faultCollector.list())
        return { notFound: true }
    }
    return {
        props: { email, jti } as Props,
    }
}
