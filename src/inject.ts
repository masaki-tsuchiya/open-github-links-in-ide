import "./inject.css"
import { Editor, EDITORS } from "./types"
import { getOptions, debounce } from "./utils"

const run = async () => {
  const OPTIONS = await getOptions()

  function debug(...args: unknown[]) {
    // eslint-disable-next-line no-console
    if (OPTIONS.showDebugMessages) console.log.apply(null, ["[OPEN-IN-IDE EXTENSION]", ...args])
  }

  const EDITOR_OPENERS: {
    [e in Editor]: (repo: string, file: string, line?: string) => string
  } = {
    vscode: (repo: string, file: string, line?: string) => {
      const url = `vscode://file/${OPTIONS.localPathForRepositories}/${repo}/${file}:${line ?? "1"}`
      location.href = url
      return url
    },
    "vscode-wsl": (repo: string, file: string, line?: string) => {
      const url = `vscode://vscode-remote/wsl+Ubuntu/${OPTIONS.localPathForRepositories}/${repo}/${file}:${
        line ?? "1"
      }:1`
      location.href = url
      return url
    },
    vscodium: (repo: string, file: string, line?: string) => {
      const url = `vscodium://file/${OPTIONS.localPathForRepositories}/${repo}/${file}:${line ?? "1"}`
      location.href = url
      return url
    },
    "vscodium-wsl": (repo: string, file: string, line?: string) => {
      const url = `vscodium://vscode-remote/wsl+Ubuntu/${OPTIONS.localPathForRepositories}/${repo}/${file}:${
        line ?? "1"
      }:1`
      location.href = url
      return url
    },
    "vscode-insiders": (repo: string, file: string, line?: string) => {
      const url = `vscode-insiders://file/${OPTIONS.localPathForRepositories}/${repo}/${file}:${line ?? "1"}`
      location.href = url
      return url
    },
    "vscode-insiders-wsl": (repo: string, file: string, line?: string) => {
      const url = `vscode-insiders://vscode-remote/wsl+Ubuntu/${OPTIONS.localPathForRepositories}/${repo}/${file}:${
        line ?? "1"
      }:1`
      location.href = url
      return url
    },
    phpstorm: (repo: string, file: string, line?: string) => {
      const url = `phpstorm://open?file=${OPTIONS.localPathForRepositories}/${repo}/${file}&line=${line ?? "1"}`
      location.href = url
      return url
    },
    "intellij-idea": (repo: string, file: string, line?: string) => {
      const url = `idea://open?file=${OPTIONS.localPathForRepositories}/${repo}/${file}&line=${line ?? "1"}`
      location.href = url
      return url
    },
    webstorm: (repo: string, file: string, line?: string) => {
      const url = `webstorm://open?file=${OPTIONS.localPathForRepositories}/${repo}/${file}&line=${line ?? "1"}`
      location.href = url
      return url
    },
    goland: (repo: string, file: string, line?: string) => {
      const url = `goland://open?file=${OPTIONS.localPathForRepositories}/${repo}/${file}&line=${line ?? "1"}`
      location.href = url
      return url
    },
    clion: (repo: string, file: string, line?: string) => {
      const url = `clion://open?file=${OPTIONS.localPathForRepositories}/${repo}/${file}&line=${line ?? "1"}`
      location.href = url
      return url
    },
    "jetbrains-webserver": (repo: string, file: string, line?: string) => {
      const url = `http://localhost:63342/api/file?file=${OPTIONS.localPathForRepositories}/${repo}/${file}&line=${
        line ?? "1"
      }`
      fetch(url).catch(() =>
        alert(
          `ファイルを開けませんでした。\nIDE の内蔵 Web サーバーが localhost:63342 で起動しているか確認してください。`,
        ),
      )
      return url
    },
  }

  const generateIconElement = (repo: string, file: string, lineNumber?: string | null) => {
    const editorIconSpanElement = document.createElement("span")
    const filename = file.split("/").pop() as string
    const editorName = EDITORS[OPTIONS.defaultIde].name
    editorIconSpanElement.title = lineNumber
      ? `${filename} の ${lineNumber} 行目を ${editorName} で開く`
      : `${filename} を ${editorName} で開く`
    editorIconSpanElement.classList.add("open-in-ide-icon")

    const editorIconImgElement = document.createElement("img")
    editorIconImgElement.src = chrome.runtime.getURL(EDITORS[OPTIONS.defaultIde].getIcon(32))
    editorIconSpanElement.appendChild(editorIconImgElement)

    editorIconSpanElement.addEventListener("click", e => {
      e.preventDefault()
      const editorUrl = EDITOR_OPENERS[OPTIONS.defaultIde](repo, file, lineNumber ?? undefined)
      debug(`Opened ${editorUrl}`)
    })
    return editorIconSpanElement
  }

  const filePathRegExp = /.+\/([^/]+)\/(blob|tree)\/[^/]+\/(.*)/

  const addEditorIcons = () => {
    debug("Adding editor icons")

    let addedIconsCounter = 0

    // -------------------------------
    // repository content (files list)
    // -------------------------------

    if (OPTIONS.showIconInFileTree) {
      const files = document.querySelectorAll(
        '[aria-labelledby="files"].js-navigation-container > .Box-row.js-navigation-item .css-truncate',
      )

      files.forEach(fileElement => {
        // don't add a new icon if icon already exists
        if (fileElement.parentNode?.querySelector(".open-in-ide-icon")) return

        const fileUrl = fileElement.querySelector("a")?.getAttribute("href")
        if (!fileUrl || !filePathRegExp.test(fileUrl)) return

        const pathInfo = filePathRegExp.exec(fileUrl)
        const repo = pathInfo?.[1]
        const file = pathInfo?.[3]
        if (!repo || !file) return

        const editorIconElement = generateIconElement(repo, file)
        editorIconElement.classList.add("open-in-ide-icon-file-explorer")

        fileElement.parentNode?.insertBefore(editorIconElement, fileElement.nextSibling)
        addedIconsCounter++
      })
    }

    // --------------------------------------------
    // file links (files changed view & discussions)
    // --------------------------------------------

    if (OPTIONS.showIconOnFileBlockHeaders || OPTIONS.showIconOnLineNumbers) {
      let inFilesChangedView = true

      // select file blocks
      let primaryLinks = document.querySelectorAll<HTMLAnchorElement>(".file a.Link--primary[title]") // in files changed view

      if (!primaryLinks.length) {
        primaryLinks = document.querySelectorAll<HTMLAnchorElement>(".js-comment-container a.Link--primary.text-mono") // in discussion
        inFilesChangedView = false
      }

      const repo = window.location.href.split("/")[4]

      primaryLinks.forEach(linkElement => {
        // GitHub truncates long paths in the link text ("...c/main/java/..."),
        // while the title attribute of file headers keeps the full path
        const linkPath = inFilesChangedView && linkElement.title !== "" ? linkElement.title : linkElement.innerText
        const file = linkPath
          .split("→") // when file was renamed
          .pop()
          ?.trim()

        // no file found
        if (!file) return

        // a truncated path points to a file that does not exist:
        // JetBrains IDEs would open an empty editor and create its parent directories
        if (file.startsWith("...") || file.startsWith("…")) {
          debug(`Ignored truncated file path: ${file}`)
          return
        }

        let lineNumberForFileBlock

        const fileElement = linkElement.closest(inFilesChangedView ? ".file" : ".js-comment-container")

        if (fileElement) {
          if (!inFilesChangedView) {
            // in discussion
            const lineNumberNodes = fileElement.querySelectorAll("td[data-line-number]")

            if (lineNumberNodes.length === 0) return // length can be equal to zero in case of resolved comment for example

            // get last line number
            lineNumberForFileBlock = lineNumberNodes[lineNumberNodes.length - 1].getAttribute("data-line-number")
          } else {
            const firstLineNumberNode = fileElement.querySelector(
              "td.blob-num-deletion[data-line-number], td.blob-num-addition[data-line-number]",
            )
            // get first line number
            lineNumberForFileBlock = firstLineNumberNode?.getAttribute("data-line-number")
          }
        } else {
          // no line number available
        }

        if (
          OPTIONS.showIconOnFileBlockHeaders &&
          // don't add a new icon if icon already exists
          !linkElement.parentNode?.querySelector(".open-in-ide-icon")
        ) {
          const editorIconElement = generateIconElement(repo, file, lineNumberForFileBlock)

          linkElement.parentNode?.insertBefore(editorIconElement, null)
          addedIconsCounter++
        }

        // add icon on each line number
        if (OPTIONS.showIconOnLineNumbers && fileElement) {
          const clickableLineNumbersNodes = fileElement.querySelectorAll("td.blob-num[data-line-number]")

          clickableLineNumbersNodes.forEach(lineNumberNode => {
            // don't add a new icon if icon already exists
            if (lineNumberNode.querySelector(".open-in-ide-icon")) return

            const lineNumber = lineNumberNode.getAttribute("data-line-number")

            const editorIconElement = generateIconElement(repo, file, lineNumber)

            lineNumberNode.classList.add("js-open-in-ide-icon-added")
            lineNumberNode.appendChild(editorIconElement)
            addedIconsCounter++
          })
        }
      })
    }

    // ----------------------------------------------------------------
    // files changed view in the new pull request experience (React UI)
    // ----------------------------------------------------------------

    if (OPTIONS.showIconOnFileBlockHeaders || OPTIONS.showIconOnLineNumbers) {
      const repo = window.location.href.split("/")[4]

      // class names end with a generated hash ("diffLineRow__K43czL"),
      // so rely on roles, data attributes and class name prefixes only
      const diffTables = document.querySelectorAll<HTMLTableElement>('table[aria-label^="Diff for: "]')

      diffTables.forEach(tableElement => {
        // the file header truncates long paths ("...e_number/country_picker/..."),
        // while the aria-label of the diff table keeps the full path
        const file = (tableElement.getAttribute("aria-label") ?? "")
          .replace(/^Diff for: /, "")
          .split("→") // when file was renamed
          .pop()
          ?.trim()

        if (!file) return

        // left side line numbers are the lines of the base file: they don't match the local file
        const lineNumberCells = tableElement.querySelectorAll<HTMLTableCellElement>(
          'td[data-diff-cell="line-number"][data-line-number]:not([data-diff-side="left"])',
        )

        if (OPTIONS.showIconOnFileBlockHeaders) {
          const filePathSection = tableElement
            .closest('[role="region"][id^="diff-"]')
            ?.querySelector('[data-diff-header-wrapper] [class*="file-path-section"]')

          const fileHeader = filePathSection?.parentElement

          // the file path section hides its overflow: put the icon right after it, in the header
          if (filePathSection && fileHeader && !fileHeader.querySelector(":scope > .open-in-ide-icon")) {
            // first added line, or first line of the diff when only lines were deleted
            const cells = Array.from(lineNumberCells)
            const firstLineNumberCell =
              cells.find(cell => cell.getAttribute("style")?.includes("addition")) ??
              (cells.length > 0 ? cells[0] : undefined)

            const editorIconElement = generateIconElement(
              repo,
              file,
              firstLineNumberCell?.getAttribute("data-line-number"),
            )
            editorIconElement.classList.add("open-in-ide-icon-new-diff-header")

            fileHeader.insertBefore(editorIconElement, filePathSection.nextSibling)
            addedIconsCounter++
          }
        }

        if (OPTIONS.showIconOnLineNumbers) {
          lineNumberCells.forEach(lineNumberCell => {
            // don't add a new icon if icon already exists
            if (lineNumberCell.querySelector(":scope > .open-in-ide-icon")) return

            const editorIconElement = generateIconElement(repo, file, lineNumberCell.getAttribute("data-line-number"))
            editorIconElement.classList.add("open-in-ide-icon-new-diff-line-number")

            // the line number cell selects the line on click: keep GitHub from handling the icon clicks
            const stopPropagation = (e: Event) => e.stopPropagation()
            editorIconElement.addEventListener("pointerdown", stopPropagation)
            editorIconElement.addEventListener("mousedown", stopPropagation)
            editorIconElement.addEventListener("click", stopPropagation)

            lineNumberCell.classList.add("js-open-in-ide-icon-added")
            lineNumberCell.appendChild(editorIconElement)
            addedIconsCounter++
          })
        }
      })
    }

    debug(`Added ${addedIconsCounter} new editor icons`)
  }

  // observe content changes
  const observeChanges = () => {
    debug("Observing page changes")

    // the new pull request experience may render the diffs outside of .repository-content,
    // and loads them progressively ("Load Diff"): observe the whole page in this case
    const repositoryContent = document.querySelector(".repository-content")
    const diffContent = document.querySelector('[data-testid="diff-content"]')
    const content =
      repositoryContent && !(diffContent && !repositoryContent.contains(diffContent))
        ? repositoryContent
        : document.body

    pageChangeObserver.observe(content, {
      childList: true,
      subtree: true,
    })
  }

  // inject CSS rules for GitHub elements
  const styleNode = document.createElement("style")

  if (OPTIONS.showIconOnLineNumbers)
    // hide file numbers on hover
    styleNode.innerHTML += `tr:hover > td.js-open-in-ide-icon-added::before {
      display: none;
    }`

  document.head.appendChild(styleNode)

  // set up an observer
  const pageChangeObserver = new MutationObserver(function (mutations) {
    mutations.forEach(
      debounce(function (mutation: MutationRecord) {
        // prevent recursive mutation observation
        if ((mutation.target as Element).querySelector(":scope > .open-in-ide-icon")) return
        debug("Detected page changes:")
        debug(mutation.target)
        addEditorIcons()
        observeChanges()
      }),
    )
  })

  addEditorIcons()
  observeChanges()

  // observe route change
  pageChangeObserver.observe(document.head, {
    childList: true,
  })
}

void run()
