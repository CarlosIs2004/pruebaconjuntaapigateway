import { useState, useEffect } from "react"
import { auditApi } from "@/lib/api"
import type { AuditEvent } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Search, ShieldAlert, Calendar, User as UserIcon } from "lucide-react"

const actionColors: Record<string, string> = {
  CREATE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200",
  UPDATE: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-200",
  DELETE: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border-red-200",
  LOGIN: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200",
  LOGOUT: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200",
}

function formatUser(u?: string): string {
  if (!u || u === "sistema") return "Sistema"
  if (u.length > 20 && u.includes("-")) {
    return `Operador #${u.slice(0, 6)}`
  }
  return u
}

function formatDatos(datos?: any): React.ReactNode {
  if (!datos) return <span className="text-muted-foreground italic text-xs">Sin detalles</span>
  if (typeof datos === "string") {
    try {
      datos = JSON.parse(datos)
    } catch {
      return <span className="text-xs text-muted-foreground">{datos}</span>
    }
  }

  const keys = Object.keys(datos)
  if (keys.length === 0) return <span className="text-muted-foreground italic text-xs">Sin detalles</span>

  return (
    <div className="flex flex-wrap gap-1 items-center">
      {keys.map((k) => {
        let val = datos[k]
        if (val === null || val === undefined) return null
        if (typeof val === "object") val = JSON.stringify(val)
        let formattedKey = k
        if (k === "idTicket") formattedKey = "Ticket"
        if (k === "idEspacio") formattedKey = "Espacio"
        if (k === "idVehiculo") formattedKey = "Vehículo"
        if (k === "valorRecaudado") formattedKey = "Valor"
        if (k === "metodoPago") formattedKey = "Pago"

        let formattedVal = String(val)
        if (typeof val === "string" && val.length > 20 && val.includes("-")) {
          formattedVal = `#${val.slice(0, 6)}`
        } else if (k === "valorRecaudado") {
          formattedVal = `$${Number(val).toFixed(2)}`
        }

        return (
          <span key={k} className="inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-[11px] font-mono border">
            <span className="font-semibold text-muted-foreground">{formattedKey}:</span>
            <span className="font-medium text-foreground">{formattedVal}</span>
          </span>
        )
      })}
    </div>
  )
}

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const data = await auditApi.list()
        setEvents(data || [])
      } catch {
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = events.filter((e) =>
    !search || e.accion.toLowerCase().includes(search.toLowerCase()) ||
    e.entidad.toLowerCase().includes(search.toLowerCase()) ||
    e.usuario?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Auditoría del Sistema</h1>
          <p className="text-sm text-muted-foreground">Registro de trazabilidad y eventos de seguridad.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por acción, entidad o usuario..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-4 h-9 text-sm"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Acción</TableHead>
                <TableHead className="w-36">Entidad</TableHead>
                <TableHead className="w-44">Usuario</TableHead>
                <TableHead>Detalles</TableHead>
                <TableHead className="w-40">Fecha / Hora</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12">
                    <p className="text-sm text-muted-foreground">Cargando eventos de auditoría...</p>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12">
                    <ShieldAlert className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                    <p className="text-sm font-medium">No se encontraron eventos</p>
                  </TableCell>
                </TableRow>
              ) : filtered.map((ev) => {
                const colorClass = actionColors[ev.accion] || "bg-muted text-muted-foreground"
                return (
                  <TableRow key={ev.id} className="hover:bg-muted/40">
                    <TableCell>
                      <Badge variant="outline" className={`font-mono text-[11px] ${colorClass}`}>
                        {ev.accion}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold text-sm">
                      {ev.entidad}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs">
                        <UserIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span>{formatUser(ev.usuario)}</span>
                      </div>
                    </TableCell>
                    <TableCell>{formatDatos(ev.datos)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{new Date(ev.fecha || ev.createdAt || Date.now()).toLocaleString("es-ES", {
                          day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
                        })}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
