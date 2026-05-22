const socket = io()

const total = document.getElementById("total")
const statusEl = document.getElementById("status")
const number = document.getElementById("number")
const save = document.getElementById("save")
const msg = document.getElementById("msg")

async function loadStatus() {

  const req = await fetch("/api/status")
  const res = await req.json()

  updateStatus(res)
}

function updateStatus(data) {

  total.textContent = data.totalCall

  statusEl.textContent = data.status

  if (data.status === "Online") {
    statusEl.style.color = "#10b981"
  } else {
    statusEl.style.color = "#ef4444"
  }

}

socket.on("status", updateStatus)

save.onclick = async () => {

  const nomor = number.value

  if (!nomor) {
    msg.innerText = "Nomor tidak boleh kosong"
    msg.style.color = "red"
    return
  }

  msg.innerText = "Processing..."

  const req = await fetch("/api/call", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      number: nomor
    })
  })

  const res = await req.json()

  msg.innerText = res.message

  msg.style.color = res.status
    ? "#10b981"
    : "#ef4444"

  if (res.status) {
    number.value = ""
  }

}

loadStatus()
