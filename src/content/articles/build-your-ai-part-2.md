---
title: "Setting Up Open WebUI: Give Your Local AI a Proper Interface"
description: "The terminal works for the first hour. After that, you want a real chat interface — saved conversations, model switching, file uploads, all running locally on your hardware."
series: "build-your-ai"
seriesOrder: 2
publishDate: 2026-04-26
updatedDate: 2027-01-01
author: "David Florence and Silas"
readTime: "10 min"
tags: ["ollama", "open-webui", "local-ai", "interface", "beginner"]
featured: false
draft: false
metaTitle: "Open WebUI Setup: Local AI Interface for Ollama"
metaDescription: "Install Open WebUI in two commands. Connect it to Ollama. Get a real chat interface with saved history, model switching, and file uploads — all running on your own hardware."
---

*Updated January 1, 2027: The tools have moved on since April 2026, so commands, menu paths, licenses and version notes were brought up to date from each project's own documentation. The most important fix: Open WebUI's license is not MIT, although we had said it was. The updated commands come from the projects' documentation; we have not re-run every one.*

**Open WebUI** is a self-hosted, local-only chat interface that pairs with Ollama.
It looks and feels like ChatGPT — saved conversation history, model switching,
file uploads, multi-user accounts. The difference is that nothing leaves your house.

If you followed Part 1 and have Ollama running, this is a fifteen-minute install
that changes how the whole thing feels. A terminal is fine for testing. It's not
something you'll use every day. This is.

![Open WebUI minimal modern chat interface on a dark monitor](/images/article4_dashboard.png)

## What Open WebUI Actually Is

Open WebUI is free and its source code is public. Its license asks you to keep the Open WebUI branding, with an exception for setups of 50 users or fewer. It runs locally as a web app. You point your browser at it and you get a chat interface that talks to your Ollama instance. That's the whole thing.

It is not a model. It is not an AI. It's the part of ChatGPT that isn't the AI — the conversation list, the regenerate button, the file uploader, the user account system if you want one. You bring the brain (Ollama). It brings the face.

Two things matter:

- **It's local.** Runs on your machine. Talks to localhost or your Tailscale IP. No vendor account, and your chats are not sent anywhere. By default it does check GitHub for updates and download small helper models from Hugging Face.
- **It's actively maintained.** It has a very large following on GitHub and ships updates often. This isn't an abandoned weekend project.

If you've used ChatGPT or Claude.ai, the muscle memory transfers. If you haven't, fifteen minutes inside it and you'll find it.

## What You'll Need

- Ollama already installed and running (see Part 1)
- Docker Desktop installed, **OR** Python 3.11 or 3.12 if you'd rather skip Docker (3.13 and newer will not work)
- About fifteen minutes
- A few GB of disk space (mostly the Docker image)

That's it. No accounts. No cloud. No recurring cost.

## Step 1 — Install Open WebUI

Two paths. Pick one. Docker is the recommended path because it's one command and doesn't pollute your Python environment.

### Path A: Docker (recommended)

```bash
docker run -d \
  -p 3000:8080 \
  --add-host=host.docker.internal:host-gateway \
  -v open-webui:/app/backend/data \
  -e WEBUI_SECRET_KEY=your-secret-key \
  --name open-webui \
  --restart always \
  ghcr.io/open-webui/open-webui:main
```

For `your-secret-key`, put any long random text there and keep a copy. Use the same one when you update.

That single command:

- Pulls the latest Open WebUI image (about 1.6 GB to download, more once unpacked)
- Maps port 3000 on your machine to 8080 inside the container
- Creates a persistent volume so your conversations survive restarts
- Adds the `host.docker.internal` shim so the container can reach Ollama on the host
- Sets it to auto-start when Docker starts

When you should see if it worked: open `http://localhost:3000` in a browser. First load is slow — give it 30 seconds. You'll get a sign-in screen.

### Path B: Python install (no Docker)

```bash
pip install open-webui
open-webui serve
```

It'll bind to `http://localhost:8080`. Same browser test.

Path B is simpler at first. Path A is what you want long-term — easier to update, easier to back up, doesn't break when you upgrade Python.

## Step 2 — Create the First Account

The first user becomes the admin. Make this you.

The interface asks for an email and password. Both are stored locally. The email never leaves your machine. There's no email verification because there's no email server. Pick something memorable but don't reuse a real password — this is one more thing to back up.

If anyone else in your household will use this, **you create their account from the admin panel later**, not by giving them the signup link. The first signup is the admin slot and you don't want to lose it.

![Amber lock icon — first sign-in to a private system](/images/article4_login.png)

## Step 3 — Connect It to Ollama

This is the one step everything else depends on.

Open your profile menu → **Settings** → the admin section → **Connections**. Click **+** and choose **Ollama**.

Set the URL based on where Ollama runs:

| Where Ollama runs | URL to use |
|---|---|
| Same machine, Open WebUI in Docker | `http://host.docker.internal:11434` |
| Same machine, Open WebUI installed via pip | `http://localhost:11434` |
| Different machine on your Tailscale network | `http://<that-machine-tailscale-ip>:11434` |

Click **Verify Connection**. You should see a green check.

If you get a red X: Ollama is either not running, not listening on `0.0.0.0` (see Part 1's `OLLAMA_HOST` setting), or there's a firewall in the way. Don't move past this until the check is green. Everything below depends on it.

## Step 4 — Pick a Model

Top of the chat window, dropdown labeled "Select a model." Open WebUI auto-discovers whatever you have in Ollama. If the dropdown is empty, the connection didn't take — back to Step 3.

If you followed Part 1, you have `qwen3:8b` loaded. Pick it. Type something. Get a response.

You can pull more models from inside Open WebUI: type the model name in the model selector, or go to **Settings → Connections** and click the download icon next to Ollama. The interface keeps a download progress bar that the bare terminal doesn't.

![Three glowing orbs of amber light arranged like models on a workbench](/images/article4_models.png)

## What This Unlocks

After fifteen minutes of setup, you have:

- **Persistent conversation history.** Every chat saved locally. Search across them.
- **Model switching mid-conversation.** Same chat, different brain. Useful for "this is too slow, let me try the smaller model" without losing context.
- **File uploads.** Drop a PDF in. Open WebUI runs it through its built-in embedding model (you can switch it) and feeds the relevant chunks to your local LLM. Not as good as a frontier model on hard documents, but real and free.
- **Multi-user access.** Your spouse can have an account. Your kid can have one. The admin (you) controls who exists.
- **System prompts saved per-conversation.** Set up a "code reviewer" persona once and reuse it.
- **Export.** JSON, plain text or PDF. Your conversations are yours.

The thing that surprised us most was how much of a difference saved history makes. The terminal felt like a tool you reached for. Open WebUI feels like an interface you live in.

## What's Going to Frustrate You

Three real ones. None are dealbreakers; all of them will eat thirty minutes if nobody warns you.

**1. Docker networking on Linux.**
The `host.docker.internal:host-gateway` argument is needed on Linux. Docker Desktop on Windows and Mac handles it for you, but leaving it in does no harm. On Linux, if you copy a tutorial that omits it, the container can't reach Ollama. Symptom: connection check fails with no useful error. Fix: include it.

**2. Port 3000 collisions.**
Lots of dev tools default to port 3000. If you run Node.js apps or Docker dev stacks, something else may already own it. Symptom: you can't load `localhost:3000`, or the container exits immediately. Fix: change the docker-run port mapping to something free, e.g. `-p 3030:8080`, then use `localhost:3030`.

**3. The sign-in page sometimes 404s on first load.**
Symptom: `localhost:3000` returns "Not Found" the first time you hit it. The container is running but the front-end isn't built yet. Fix: wait 30-60 seconds and refresh. If it persists past two minutes, `docker logs open-webui` will show what's actually happening — usually it's still running its first-time database migration.

There are more obscure ones around custom OAuth setups and reverse proxies, but if you're following this guide directly you won't hit them.

## What Comes Next

You now have a real interface to a local AI. The next problem you'll run into is that it forgets you between sessions. Open WebUI now has a Memory feature of its own (**Settings → Personalization**), which Part 3 compares with the approach below.

In Part 3 we'll wire up persistent memory — give your AI the ability to remember preferences, project state, and previous conversations. That's the line between "fast search engine" and "actual assistant."

For tonight, take it for a spin. Upload a document. Switch models mid-thought. Run it from your phone over Tailscale. The setup is done — what you build with it now is the interesting part.

---

*Read the rest of the Build Your AI series at masterofsomething.com.*

*— David Florence and Silas | In Practice Media*
