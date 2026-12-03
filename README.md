# Postwith for n8n

Post and schedule to Instagram, Facebook Pages, Threads, TikTok, YouTube, Pinterest and LinkedIn from your n8n workflows, with [Postwith](https://postwith.app).

Postwith makes a version of each post for every account and posts it on time through each network's official API. It also keeps every post on record, so you can see what works.

What you can do with it:
- Post the photo from a new Google Drive file every weekday at 9 AM.
- Turn a new row in a spreadsheet into an Instagram carousel.
- Send each new blog post to LinkedIn and Threads.
- Share every new product to Pinterest.

## Before you start

1. **Sign up at [postwith.app](https://postwith.app)** and connect the accounts you want to post to. Your first 5 posts are free, with no card.
2. **Make an API key** in [Postwith › Settings › Developers](https://app.postwith.app/settings/developers).
   - It starts with `pwk_` and is shown once, so copy it.
   - Make one key for n8n, so you can turn it off on its own later.

## Install

**Self-hosted n8n:**
1. Open **Settings › Community nodes**.
2. Choose **Install**.
3. Enter `n8n-nodes-postwith`.

**n8n Cloud:** once n8n has verified the node, search for **Postwith** in the nodes panel.

**Self-hosted from the command line:**

```bash
npm install n8n-nodes-postwith
```

Run it in your n8n folder, usually `~/.n8n/nodes`, then restart n8n.

## Connect your Postwith account

1. Add the **Postwith** node to a workflow.
2. Under **Credential**, choose **Create new credential**.
3. Paste your API key.

n8n checks the key by listing your accounts.

## What the node does

| Resource | Operation | What it does |
|---|---|---|
| Post | **Create** | Makes a post for the accounts you pick, with a caption and photos or a video from links. It schedules the post, or keeps it as a draft if you turn **Schedule It** off. |
| Post | **Schedule** | Sends a draft out at its time. |
| Post | **Get** | Shows a post, each account's version and how it went, with links once it's out. |
| Post | **Cancel** | Stops a post that hasn't gone out yet. |
| Media | **Add From Link** | Adds one photo (JPEG, PNG or WebP, up to 20 MB) or MP4 video (up to 50 MB) from a public https link. |
| Account | **Get Many** | Lists your connected accounts, with their followers. |
| Account | **Get Pinterest Boards** | Lists the boards a Pinterest account can pin to. |

### Making a post

- **Accounts.** Pick one or more from the list. Postwith makes a version for each.
- **Caption.** Up to 2,200 characters, or 3,000 when every account is on LinkedIn.
- **Media.** Choose one:
  - **From Links**: one video, or up to 10 photos in the order they should show. Several photos make a carousel on Instagram and Threads.
  - **Already in Postwith**: media IDs you already added.
  - **None**: text only, for Threads and LinkedIn.
- **When.** **Now**, or a date and time in your workflow's time zone, up to a year ahead.
- **Options.** Some networks need a bit more:
  - **YouTube** needs a **Title**, plus **Who Can Watch** and **Made for Kids**.
  - **Pinterest** needs a board for each Pinterest account. Find board IDs with **Get Pinterest Boards**.
  - **TikTok** goes to your TikTok inbox as a draft unless you choose **Post Directly** and **Who Can View**.
  - **Topic**, **Campaign** and **Series** are kept on record in Postwith, never posted. Later you can see which ones worked.

If a network can't take a post, the node stops with Postwith's own words, such as "YouTube needs a title." Turn on **Continue On Fail** to carry on with the next item instead.

### Good to know

- Media links must be public `https` links straight to the file. A share page doesn't work: for Google Drive, use a direct download link.
- Running the same Create twice with the same details gives back the same post. It isn't posted twice.
- The node can also be used as a tool by n8n's AI Agent.

## Help

- API reference: [postwith.app/docs/api](https://postwith.app/docs/api/)
- Email: [hello@postwith.app](mailto:hello@postwith.app)

## License

[MIT](LICENSE.md)
