import { useState, useEffect } from "react"
import { auditApi, personsApi, usersApi } from "@/lib/api"
import type { AuditEvent } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Search, ShieldAlert, Calendar, User as UserIcon, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

const actionColors: Record<string, string> = {
  CREATE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200",
  UPDATE: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-200",
  DELETE: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border-red-200",
  LOGIN: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200",
  LOGOUT: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200",
}

function formatUser(u?: string, userMap?: Map<string, string>): string {
  if (!u || u === "sistema") return "Sistema"
  if (userMap && userMap.has(u)) {
    return userMap.get(u)!
  }
  if (u.length > 20 && u.includes("-")) {
    const found = userMap?.get(u)
    if (found) return found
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
    <div className="flex flex-wrap gap-1">
      {keys.map((k) => {
        const val = datos[k]
        if (val === null || val === undefined || val === "") return null
        return (
          <span
            key={k}
            className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] bg-muted/60 border text-foreground/80 font-mono"
          >
            <strong className="font-semibold text-muted-foreground mr-1">{k}:</strong>
            {typeof val === "object" ? JSON.stringify(val) : String(val)}
          </span>
        )
      })}
    </div>
  )
}

export default function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([])
  const [userMap, setUserMap] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState("")

  const load = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    try {
      const [data, persons, users] = await Promise.all([
        auditApi.list().catch(() => []),
        personsApi.list().catch(() => []),
        usersApi.list().catch(() => []),
      ])

      const map = new Map<string, string>()
      // Map persons
      persons.forEach((p: any) => {
        const fullName = `${p.firstName} ${p.lastName}`.trim()
        if (p.id) map.set(p.id, fullName)
        if (p.user?.username) map.set(p.user.username, `${fullName} (@${p.user.username})`)
      })
      // Map users
      users.forEach((u: any) => {
        if (u.id) map.set(u.id, u.username)
        if (u.idPerson && !map.has(u.idPerson)) map.set(u.idPerson, u.username)
      })
      setUserMap(map)

      // Order newest first
      const sorted = (data || []).sort((a, b) => {
        const da = new Date(a.timestamp || a.fecha || a.createdAt || 0).getTime()
        const db = new Date(b.timestamp || b.fecha || b.createdAt || 0).getTime()
        return db - da
      })
      setEvents(sorted)
    } catch {
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    load()
    const interval = setInterval(() => load(), 5000)
    return () => clearInterval(interval)
  }, [])

  const filtered = events.filter((e) => {
    const uVal = e.usuario || e.username
    const formattedU = formatUser(uVal, userMap)
    return (
      !search ||
      e.accion.toLowerCase().includes(search.toLowerCase()) ||
      e.entidad.toLowerCase().includes(search.toLowerCase()) ||
      uVal?.toLowerCase().includes(search.toLowerCase()) ||
      formattedU.toLowerCase().includes(search.toLowerCase())
    )
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Auditoría del Sistema</h1>
          <p className="text-sm text-muted-foreground">Registro de trazabilidad y eventos de seguridad en tiempo real.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por acción, entidad o usuario..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-4 h-9 text-sm"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => load(true)}
            disabled={refreshing}
            className="h-9"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
            Refrescar
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Acción</TableHead>
                <TableHead className="w-36">Entidad</TableHead>
                <TableHead className="w-52">Usuario / Operador</TableHead>
                <TableHead>Detalles</TableHead>
                <TableHead className="w-44">Fecha / Hora</TableHead>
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
                const userVal = ev.usuario || ev.username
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
                      <div className="flex items-center gap-1.5 text-xs font-medium">
                        <UserIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span>{formatUser(userVal, userMap)}</span>
                      </div>
                    </TableCell>
                    <TableCell>{formatDatos(ev.datos)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                        <span>
                          {(() => {
                            const datosObj: Record<string, any> = typeof ev.datos === "object" && ev.datos !== null ? ev.datos : {}
                            const isUpdate = ev.accion === "UPDATE" || ev.accion === "DELETE" || ev.accion === "PATCH"
                            const raw: any = isUpdate
                              ? (datosObj.fechaModificacion || datosObj.fechaHoraSalida || datosObj.fechaMod || datosObj.updatedAt || ev.timestamp || ev.createdAt)
                              : (datosObj.fechaHoraIngreso || datosObj.fechaCreacion || datosObj.createdAt || ev.timestamp)
                            if (!raw || typeof raw === "object") return "Sin fecha"
                            const d = new Date(raw)
                            return isNaN(d.getTime()) ? "Fecha inválida" : d.toLocaleString("es-EC", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })
                          })()}
                        </span>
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
