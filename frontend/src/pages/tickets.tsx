import { useState, useEffect, useMemo } from "react"
import { ticketsApi, vehiclesApi, usersApi, spacesApi, asignacionesApi } from "@/lib/api"
import type { Ticket, Vehicle, User, Espacio, Asignacion } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  Plus, Loader2, DollarSign, Ban, Car, Search, X, AlertTriangle,
  User as UserIcon, ParkingCircle, Clock, Calendar
} from "lucide-react"

const estadoConfig: Record<string, { label: string; color: string }> = {
  activo: { label: "Activo", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  pagado: { label: "Pagado", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  anulado: { label: "Anulado", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
}

const tipoEspacioLabel: Record<string, string> = {
  AUTO: "Auto",
  MOTO: "Moto",
  BUSETA: "Buseta",
}

const tarifas: Record<string, number> = {
  Auto: 2.0,
  Moto: 1.0,
  Camioneta: 3.0,
}

const INITIAL_FORM = { idUsuario: "", idVehiculo: "", idEspacio: "", idEmpleado: "" }

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [espacios, setEspacios] = useState<Espacio[]>([])
  const [assignments, setAssignments] = useState<Asignacion[]>([])
  const [loading, setLoading] = useState(true)

  // Form state
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(INITIAL_FORM)
  const [formErrors, setFormErrors] = useState("")

  // Filters
  const [search, setSearch] = useState("")
  const [filterEstado, setFilterEstado] = useState<string>("todos")

  // Cobrar dialog
  const [cobrando, setCobrando] = useState<Ticket | null>(null)
  const [cobrandoLoading, setCobrandoLoading] = useState(false)

  const load = async () => {
    try {
      const [t, v, u, e, a] = await Promise.all([
        ticketsApi.list(),
        vehiclesApi.list(),
        usersApi.list(),
        spacesApi.list(),
        asignacionesApi.list().catch(() => []),
      ])
      setTickets(t || [])
      setVehicles(v || [])
      setUsers(u || [])
      setEspacios(e || [])
      setAssignments(a || [])
    } catch {
      toast.error("Error al cargar datos")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  // ── Maps ──────────────────────────────────────────────────────────
  const userMap = useMemo(() => {
    const m = new Map<string, User>()
    for (const u of users) m.set(u.idPerson, u)
    return m
  }, [users])

  const vehicleMap = useMemo(() => {
    const m = new Map<string, Vehicle>()
    for (const v of vehicles) m.set(v.id, v)
    return m
  }, [vehicles])

  const espacioMap = useMemo(() => {
    const m = new Map<string, Espacio>()
    for (const e of espacios) m.set(e.id, e)
    return m
  }, [espacios])

  // Vehicle IDs by user (from assignments)
  const userVehicleIds = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const a of assignments) {
      if (a.active !== false) {
        const list = m.get(a.userId) || []
        list.push(a.vehicleId)
        m.set(a.userId, list)
      }
    }
    return m
  }, [assignments])

  // ── Filters ──────────────────────────────────────────────────────
  const activeUsers = useMemo(() => users.filter((u) => u.active), [users])

  const counts = useMemo(() => {
    const byEstado: Record<string, number> = {}
    for (const t of tickets) {
      const e = t.estadoTicket || "activo"
      byEstado[e] = (byEstado[e] || 0) + 1
    }
    return { total: tickets.length, byEstado }
  }, [tickets])

  const filtrados = useMemo(() => {
    let list = tickets
    if (filterEstado !== "todos") {
      list = list.filter((t) => (t.estadoTicket || "activo") === filterEstado)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((t) => {
        const espacio = espacioMap.get(t.idEspacio) || t.espacio
        const espacioStr = espacio ? `${espacio.codigo} ${tipoEspacioLabel[espacio.tipo] || ""} ${espacio.nombreZona || ""}` : ""
        if (espacioStr.toLowerCase().includes(q)) return true

        const propName = userMap.get(t.idUsuario)?.username || t.idUsuario.slice(0, 8)
        if (propName.toLowerCase().includes(q)) return true

        const v = vehicleMap.get(t.idVehiculo) || t.vehiculo
        if (v && [v.placa, v.marca, v.modelo, v.color].some((f) => f?.toLowerCase().includes(q))) return true

        const empName = t.idEmpleado ? (userMap.get(t.idEmpleado)?.username || t.idEmpleado.slice(0, 8)) : ""
        if (empName.toLowerCase().includes(q)) return true

        const estadoLabel = estadoConfig[t.estadoTicket || "activo"]?.label || ""
        if (estadoLabel.toLowerCase().includes(q)) return true

        return false
      })
    }
    return list
  }, [tickets, filterEstado, search, userMap, vehicleMap, espacioMap])

  // ── Handlers ─────────────────────────────────────────────────────
  const handleCreate = async () => {
    setFormErrors("")
    if (!form.idEspacio) { setFormErrors("Seleccioná un espacio"); return }
    if (!form.idUsuario) { setFormErrors("Seleccioná un propietario"); return }
    if (!form.idVehiculo) { setFormErrors("Seleccioná un vehículo"); return }
    if (!form.idEmpleado) { setFormErrors("Seleccioná un recaudador"); return }

    setSaving(true)
    try {
      await ticketsApi.create({
        idEspacio: form.idEspacio,
        idUsuario: form.idUsuario,
        idVehiculo: form.idVehiculo,
        fechaHoraIngreso: new Date().toISOString(),
        idEmpleado: form.idEmpleado,
      })
      toast.success("Ticket creado")
      setOpen(false)
      setForm(INITIAL_FORM)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al crear ticket")
    } finally {
      setSaving(false)
    }
  }

  const handleCobrar = async () => {
    if (!cobrando) return
    setCobrandoLoading(true)
    try {
      await ticketsApi.cobrar(cobrando.id, new Date().toISOString())
      toast.success("Ticket cobrado")
      setCobrando(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al cobrar")
    } finally {
      setCobrandoLoading(false)
    }
  }

  const handleAnular = async (ticket: Ticket) => {
    if (!confirm("¿Estás seguro de anular este ticket?")) return
    try {
      await ticketsApi.anular(ticket.id)
      toast.success("Ticket anulado")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al anular")
    }
  }

  const resetForm = () => {
    setForm(INITIAL_FORM)
    setFormErrors("")
  }

  const set = (field: string, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      // Clear vehicle when user changes
      if (field === "idUsuario") next.idVehiculo = ""
      return next
    })
    setFormErrors("")
  }

  // Filtered vehicle list for selected user
  const availableVehicles = useMemo(() => {
    if (!form.idUsuario) return []
    const vehicleIds = userVehicleIds.get(form.idUsuario) || []
    return vehicleIds.map((vid) => vehicleMap.get(vid)).filter(Boolean) as Vehicle[]
  }, [form.idUsuario, userVehicleIds, vehicleMap])

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tickets</h1>
          <p className="text-sm text-muted-foreground">
            {counts.total} ticket{counts.total !== 1 ? "s" : ""} ·{" "}
            {(["activo", "pagado", "anulado"] as const).map((e, i) => (
              <span key={e}>
                {i > 0 && " · "}
                <span className={e === "activo" ? "text-blue-600 font-medium" : e === "pagado" ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                  {counts.byEstado[e] || 0}
                </span>{" "}
                {estadoConfig[e].label.toLowerCase()}
              </span>
            ))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {Object.entries(tarifas).map(([tipo, tarifa]) => (
            <Badge key={tipo} variant="outline" className="text-xs gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-primary/60" />
              {tipo}: ${tarifa.toFixed(2)}/h
            </Badge>
          ))}
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm() }}>
            <DialogTrigger render={<Button><Plus className="mr-2 h-4 w-4" /> Nuevo Ticket</Button>} />
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <TicketIcon className="h-5 w-5" />
                  Nuevo Ticket
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-5">
                <div className="space-y-3 rounded-lg border bg-card p-4">
                  <h3 className="text-sm font-medium text-muted-foreground">Datos del ticket</h3>

                  {/* Propietario */}
                  <div className="space-y-1">
                    <Label className="flex items-center gap-1.5">
                      <UserIcon className="h-3.5 w-3.5 text-muted-foreground" /> Propietario *
                    </Label>
                    <Select value={form.idUsuario} onValueChange={(v) => set("idUsuario", v)}>
                      <SelectTrigger>
                        {(() => {
                          if (!form.idUsuario) return <SelectValue placeholder="Seleccionar propietario" />
                          const u = userMap.get(form.idUsuario)
                          return u ? u.username : form.idUsuario.slice(0, 8)
                        })()}
                      </SelectTrigger>
                      <SelectContent>
                        {activeUsers.length === 0 ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">No hay usuarios activos</div>
                        ) : (
                          activeUsers.map((u) => (
                            <SelectItem key={u.idPerson} value={u.idPerson}>
                              <span className="flex items-center gap-2">
                                <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                                {u.username}
                              </span>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Vehículo */}
                  <div className="space-y-1">
                    <Label className="flex items-center gap-1.5">
                      <Car className="h-3.5 w-3.5 text-muted-foreground" /> Vehículo *
                    </Label>
                    <Select
                      value={form.idVehiculo}
                      onValueChange={(v) => set("idVehiculo", v)}
                      disabled={!form.idUsuario}
                    >
                      <SelectTrigger>
                        {(() => {
                          if (!form.idUsuario) return <SelectValue placeholder="Primero seleccioná un propietario" />
                          if (!form.idVehiculo) return <SelectValue placeholder="Seleccionar vehículo" />
                          const v = vehicleMap.get(form.idVehiculo)
                          return v ? `${v.placa} — ${v.marca} ${v.modelo}` : form.idVehiculo.slice(0, 8)
                        })()}
                      </SelectTrigger>
                      <SelectContent>
                        {availableVehicles.length === 0 ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">
                            {form.idUsuario ? "Este propietario no tiene vehículos asignados" : "Seleccioná un propietario primero"}
                          </div>
                        ) : (
                          availableVehicles.map((v) => (
                            <SelectItem key={v.id} value={v.id}>
                              <span className="flex items-center gap-2">
                                <span className="inline-block h-3 w-3 rounded-full border shrink-0" style={{ backgroundColor: v.color?.toLowerCase() }} />
                                {v.placa} — {v.marca} {v.modelo}
                              </span>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Espacio */}
                  <div className="space-y-1">
                    <Label className="flex items-center gap-1.5">
                      <ParkingCircle className="h-3.5 w-3.5 text-muted-foreground" /> Espacio *
                    </Label>
                    <Select value={form.idEspacio} onValueChange={(v) => set("idEspacio", v)}>
                      <SelectTrigger>
                        {(() => {
                          if (!form.idEspacio) return <SelectValue placeholder="Seleccionar espacio" />
                          const e = espacioMap.get(form.idEspacio)
                          return e ? `${e.codigo} - ${tipoEspacioLabel[e.tipo] || e.tipo} (${e.nombreZona || e.idZona.slice(0, 8)})` : form.idEspacio.slice(0, 8)
                        })()}
                      </SelectTrigger>
                      <SelectContent>
                        {espacios.filter((e) => e.estado === "DISPONIBLE").length === 0 ? (
                          <div className="p-2 text-sm text-muted-foreground text-center">No hay espacios disponibles</div>
                        ) : (
                          espacios.filter((e) => e.estado === "DISPONIBLE").map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              <span className="flex items-center gap-2">
                                <span className="inline-block h-2.5 w-2.5 rounded-full bg-green-500 shrink-0" />
                                {e.codigo} — {tipoEspacioLabel[e.tipo] || e.tipo}
                                <span className="text-muted-foreground">({e.nombreZona || "Sin zona"})</span>
                              </span>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Empleado */}
                  <div className="space-y-1">
                    <Label className="flex items-center gap-1.5">
                      <UserIcon className="h-3.5 w-3.5 text-muted-foreground" /> Recaudador *
                    </Label>
                    <Select value={form.idEmpleado} onValueChange={(v) => set("idEmpleado", v)}>
                      <SelectTrigger>
                        {(() => {
                          if (!form.idEmpleado) return <SelectValue placeholder="Seleccionar recaudador" />
                          const u = userMap.get(form.idEmpleado)
                          return u ? u.username : form.idEmpleado.slice(0, 8)
                        })()}
                      </SelectTrigger>
                      <SelectContent>
                        {activeUsers.map((u) => (
                          <SelectItem key={u.idPerson} value={u.idPerson}>
                            {u.username}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {formErrors && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <span>{formErrors}</span>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => { setOpen(false); resetForm() }}>
                    Cancelar
                  </Button>
                  <Button onClick={handleCreate} disabled={saving}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Crear Ticket
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["todos", "activo", "pagado", "anulado"] as const).map((e) => {
            const active = filterEstado === e
            const cfg = e === "todos" ? { label: "Todos", color: "" } : estadoConfig[e]
            const count = e === "todos" ? counts.total : (counts.byEstado[e] || 0)
            return (
              <button
                key={e}
                type="button"
                onClick={() => setFilterEstado(e)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {cfg.label}
                <span className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? "bg-primary-foreground/20" : "bg-background"
                }`}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
        <div className="relative flex-1 sm:max-w-72">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por espacio, propietario, vehículo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-8 h-9 text-sm"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="hidden sm:table-cell">Tipo</TableHead>
                <TableHead>Espacio</TableHead>
                <TableHead>Propietario</TableHead>
                <TableHead>Vehículo</TableHead>
                <TableHead className="hidden md:table-cell">Ingreso</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-28">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="mt-3 text-sm text-muted-foreground">Cargando tickets...</p>
                  </TableCell>
                </TableRow>
              ) : filtrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16">
                    {search || filterEstado !== "todos" ? (
                      <>
                        <Search className="mx-auto h-8 w-8 text-muted-foreground/50" />
                        <p className="mt-2 text-sm text-muted-foreground">
                          No se encontraron tickets con esos filtros
                        </p>
                        <Button
                          variant="link"
                          size="sm"
                          className="mt-1"
                          onClick={() => { setSearch(""); setFilterEstado("todos") }}
                        >
                          Limpiar filtros
                        </Button>
                      </>
                    ) : (
                      <>
                        <TicketIcon className="mx-auto h-10 w-10 text-muted-foreground/40" />
                        <p className="mt-3 text-sm font-medium">No hay tickets</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Creá el primer ticket con el botón "Nuevo Ticket"
                        </p>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtrados.map((t) => {
                  const espacio = espacioMap.get(t.idEspacio) || t.espacio
                  const v = vehicleMap.get(t.idVehiculo) || t.vehiculo
                  const propName = userMap.get(t.idUsuario)?.username || t.idUsuario.slice(0, 8)
                  const empName = t.idEmpleado ? (userMap.get(t.idEmpleado)?.username || t.idEmpleado.slice(0, 8)) : "—"
                  const cfg = estadoConfig[t.estadoTicket || "activo"] || estadoConfig.activo
                  return (
                    <TableRow key={t.id} className="group">
                      {/* Tipo */}
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                          <Car className="h-4 w-4" />
                        </div>
                      </TableCell>

                      {/* Espacio */}
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-sm leading-tight">{espacio?.codigo || t.idEspacio.slice(0, 8)}</span>
                          {espacio && (
                            <span className="text-xs text-muted-foreground leading-tight">
                              {tipoEspacioLabel[espacio.tipo] || espacio.tipo}
                              {espacio.nombreZona && ` · ${espacio.nombreZona}`}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      {/* Propietario */}
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200 shrink-0">
                            <UserIcon className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-sm">{propName}</span>
                        </div>
                      </TableCell>

                      {/* Vehículo */}
                      <TableCell>
                        {v ? (
                          <div className="flex flex-col">
                            <span className="font-mono font-semibold text-sm leading-tight">{v.placa}</span>
                            <span className="text-xs text-muted-foreground leading-tight">{v.marca} {v.modelo}</span>
                          </div>
                        ) : (
                          <span className="text-xs font-mono text-muted-foreground">{t.idVehiculo.slice(0, 8)}</span>
                        )}
                      </TableCell>

                      {/* Ingreso */}
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3 shrink-0" />
                          <span>{new Date(t.fechaHoraIngreso).toLocaleDateString("es-ES", {
                            day: "2-digit", month: "short", year: "numeric",
                            hour: "2-digit", minute: "2-digit"
                          })}</span>
                        </div>
                      </TableCell>

                      {/* Total */}
                      <TableCell>
                        <span className="font-medium text-sm">
                          ${(t.valorRecaudado || t.total || 0).toFixed(2)}
                        </span>
                      </TableCell>

                      {/* Estado */}
                      <TableCell>
                        <Badge className={cfg.color}>{cfg.label}</Badge>
                      </TableCell>

                      {/* Acciones */}
                      <TableCell>
                        <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-all duration-200">
                          {t.estadoTicket === "activo" && (
                            <>
                              <Button
                                variant="ghost" size="icon"
                                onClick={() => setCobrando(t)}
                                title="Cobrar"
                                className="h-8 w-8 text-emerald-600 hover:text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900/30"
                              >
                                <DollarSign className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost" size="icon"
                                onClick={() => handleAnular(t)}
                                title="Anular"
                                className="h-8 w-8 text-red-500 hover:text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          {t.estadoTicket !== "activo" && (
                            <span className="text-[10px] text-muted-foreground px-2 italic">—</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Cobrar dialog */}
      <Dialog open={!!cobrando} onOpenChange={(v) => { if (!v) setCobrando(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <DollarSign className="h-5 w-5" />
              Cobrar ticket
            </DialogTitle>
          </DialogHeader>

          {cobrando && (() => {
            const espacio = espacioMap.get(cobrando.idEspacio) || cobrando.espacio
            const v = vehicleMap.get(cobrando.idVehiculo) || cobrando.vehiculo
            const propName = userMap.get(cobrando.idUsuario)?.username || cobrando.idUsuario.slice(0, 8)
            return (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{propName}</p>
                    <p className="font-mono font-semibold text-sm">{v?.placa || cobrando.idVehiculo.slice(0, 8)}</p>
                  </div>
                  <Badge className="bg-blue-100 text-blue-800">Activo</Badge>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Espacio:</span> {espacio?.codigo || cobrando.idEspacio.slice(0, 8)}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Ingreso:</span>{" "}
                    {new Date(cobrando.fechaHoraIngreso).toLocaleDateString("es-ES", {
                      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
                    })}
                  </div>
                </div>
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Total a cobrar</p>
                  <p className="text-2xl font-bold text-emerald-600">
                    ${(cobrando.valorRecaudado || cobrando.total || 0).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 p-3 text-sm">
                <p className="font-medium flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                  <Clock className="h-4 w-4" />
                  Confirmar cobro
                </p>
                <p className="text-muted-foreground text-xs mt-1">
                  Se registrará la salida y se marcará el ticket como pagado.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setCobrando(null)} disabled={cobrandoLoading}>
                  Cancelar
                </Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleCobrar} disabled={cobrandoLoading}>
                  {cobrandoLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <DollarSign className="mr-1 h-4 w-4" />
                  Cobrar ${(cobrando.valorRecaudado || cobrando.total || 0).toFixed(2)}
                </Button>
              </div>
            </div>
          )})()}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Inline icon since lucide doesn't have a "ticket" icon with this name
function TicketIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2" />
      <path d="M13 17v2" />
      <path d="M13 11v2" />
    </svg>
  )
}
