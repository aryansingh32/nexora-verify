# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Certificate Administrators:** Staff who issue, manage, revoke, and audit digital credentials and QR verification tokens.
- **Verifiers / Public:** Anyone scanning a QR code or entering a certificate ID to verify authenticity.

## Product Purpose

NexoraVerify is a digital credential and certificate verification platform. It enables administrators to issue, manage, and revoke certificates with QR codes, and lets anyone verify credential authenticity in real time.

## Operating Context

- Administrators authenticate via email and password to access the management console (dashboard, users/holders, certificates, QR codes, verification logs).
- Public users verify certificates via QR code or verification lookup without signing in.

## Capabilities and Constraints

- Built with TanStack Start, TanStack Router, React, Tailwind CSS, shadcn/ui, and Supabase (Auth + Postgres).
- Admin routes are protected by Supabase session checks and server-side `assertAdmin` role verification.
- Demo admin bootstrap (`ensureDemoAdmin`) provisions the initial administrator account if none exists.
