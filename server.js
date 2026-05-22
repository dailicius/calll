import express from "express"
import http from "http"
import { Server } from "socket.io"
import P from "pino"
import readline from "readline-sync"

import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason
} from "@itsliaaa/baileys"

import { Boom } from "@hapi/boom"

const app = express()
const server = http.createServer(app)
const io = new Server(server)

app.use(express.json())
app.use(express.static("public"))

let sock
let status = "Offline"
let totalCall = 0

function normalizeNumber(num) {

  let n = String(num || "").replace(/\D/g, "")

  if (n.startsWith("0")) {
    n = "62" + n.slice(1)
  }

  if (!n.startsWith("62")) {
    throw new Error("Nomor wajib format 62xxx")
  }

  return n
}

async function startBot() {

  const { state, saveCreds } =
    await useMultiFileAuthState("./session")

  sock = makeWASocket({
    auth: state,
    logger: P({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["Shota Security", "Chrome", "1.0.0"]
  })

  if (!sock.authState.creds.registered) {

    console.clear()

    console.log("================================")
    console.log("       SHOTA SECURITY")
    console.log("================================\n")

    const nomor =
      readline.question("Masukkan nomor bot (62xxx): ")

    const code =
      await sock.requestPairingCode(
        normalizeNumber(nomor)
      )

    console.log("\n================================")
    console.log("PAIRING CODE ANDA:\n")
    console.log(code)
    console.log("\n================================")
    console.log("Masukkan code di WhatsApp")
    console.log("Perangkat Tertaut >")
    console.log("Tautkan Perangkat >")
    console.log("Tautkan dengan nomor telepon\n")
  }

  sock.ev.on("creds.update", saveCreds)

  sock.ev.on(
    "connection.update",
    async ({
      connection,
      lastDisconnect
    }) => {

      if (connection === "open") {

        status = "Online"

        io.emit("status", {
          status,
          totalCall
        })

        console.log("WhatsApp Connected")
      }

      if (connection === "close") {

        status = "Offline"

        io.emit("status", {
          status,
          totalCall
        })

        const code =
          new Boom(
            lastDisconnect?.error
          )?.output?.statusCode

        if (code !== DisconnectReason.loggedOut) {
          startBot()
        }
      }

    }
  )
}

app.get("/api/status", (req, res) => {

  res.json({
    status,
    totalCall,
    role: "Users"
  })

})

app.post("/api/call", async (req, res) => {

  try {

    if (!sock || status !== "Online") {

      return res.status(500).json({
        status: false,
        message: "Bot belum online"
      })

    }

    const number =
      normalizeNumber(req.body.number)

    const jid =
      `${number}@s.whatsapp.net`

    if (typeof sock.offerCall === "function") {

      await sock.offerCall(
        jid,
        false
      )

    } else {

      await sock.sendMessage(jid, {
        text: "Incoming call",
        footer: "Shota Security",
        nativeFlow: [
          {
            text: "Call",
            call: number
          }
        ]
      })

    }

    totalCall++

    io.emit("status", {
      status,
      totalCall
    })

    res.json({
      status: true,
      message: `Berhasil menelpon ${number}`
    })

  } catch (err) {

    res.status(500).json({
      status: false,
      message: err.message
    })

  }

})

const PORT =
  process.env.PORT || 3000

server.listen(PORT, "0.0.0.0", () => {

  console.log(
    `Server running on port ${PORT}`
  )

})

startBot()
