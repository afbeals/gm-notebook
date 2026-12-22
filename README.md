# GM Notebook

GM Notebook is a private, offline desktop notebook for preparing tabletop campaigns and running them at the table.

## Get started

A fresh install opens an empty library. Select **New campaign** to start from scratch, or **Restore backup** to import a campaign and its images. Updates use the existing local library.

For testing, restore [Shinsenkyo — The Elixir of Immortality](fixtures/Shinsenkyo%20and%20The%20Elixir%20of%20Immortality.zip) through **Library → Restore backup**. The v3 fixture contains nine prepared scenes and 26 images, with no active run or session history. Keep the ZIP intact when importing it.

## Development

Install Node.js 24 and Git. Clone this repository, open a terminal in the project directory, then run:

```sh
npm ci
npm run typecheck
npm test
npm start
```

In Windows PowerShell, use `npm.cmd` in place of `npm` if PowerShell blocks the npm script. Type `rs` in the terminal running Forge to restart the development app after changes.

The tests create disposable local libraries. They cover an empty start, fixture import and saved references, backup and restore, fresh campaign copies, dice and elapsed time, and the optional route flow.

## Package

Run `npm run make` to create a ZIP for the current OS and architecture under `out/make/zip/`. To package Windows x64 explicitly, run `npm run make -- --platform=win32 --arch=x64`. Extract the full archive before opening the app. On Windows, open `GM Notebook.exe`; the app includes its own runtime.

Campaigns are stored in Electron’s per-user app data directory. To move a campaign with its run and history, use **Game settings → Export backup**, then **Library → Restore backup** on the other computer. To transfer only prep and artwork, use **Overview → Copy campaign setup** first and export that copy.

## Desktop smoke test

1. Launch a packaged build with a fresh user profile. Verify the library starts empty and that opening and canceling the restore picker returns to the library.
2. Restore the Shinsenkyo fixture from a path with spaces. Check the artwork, the Commander script, the Bluecap Ridge and Shogunate Fleet map references, and the Prelude’s **motivations** and **vices** links.
3. Start a run and confirm four pools of ten dice. Follow an optional route to Ju-Fa’s courtyard, then quit, reopen, and choose **Resume session**.
4. Export and restore a backup again. Check that images, pins, choices and the resume point are present.
5. On Windows, check native image and ZIP dialogs, printing, keyboard focus, and layout in a small window with display scaling enabled.

Project planning and design notes are in [docs](docs/).
