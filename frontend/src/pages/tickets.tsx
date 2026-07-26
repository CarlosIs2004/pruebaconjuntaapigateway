import { useState, useEffect, useMemo } from "react"
import { useAuth } from "@/providers/auth-provider"
import { ticketsApi, vehiclesApi, usersApi, spacesApi, asignacionesApi, personsApi } from "@/lib/api"
import type { Ticket, Vehicle, User, Espacio, Asignacion, MetodoPago, Person } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  Plus, Loader2, DollarSign, Ban, Car, Search, X, AlertTriangle, Eye, Pencil, Trash2,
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

const metodoPagoOptions: { value: MetodoPago; label: string }[] = [
  { value: "efectivo", label: "Efectivo" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "transferencia", label: "Transferencia" },
  { value: "otro", label: "Otro" },
]

const INITIAL_FORM = { idUsuario: "", idVehiculo: "", idEspacio: "", idEmpleado: "" }

export default function TicketsPage() {
  const { roles: userRoles, hasRole, profile } = useAuth()
  const isRecaudador = userRoles.includes("recaudador") && !hasRole("admin") && !userRoles.includes("root")
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [espacios, setEspacios] = useState<Espacio[]>([])
  const [assignments, setAssignments] = useState<Asignacion[]>([])
  const [persons, setPersons] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)

  // Create form state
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
  const [cobrandoMetodo, setCobrandoMetodo] = useState<MetodoPago>("efectivo")
  const [cobrandoDescuento, setCobrandoDescuento] = useState("")
  const [cobrandoObs, setCobrandoObs] = useState("")

  // Detail dialog
  const [viendo, setViendo] = useState<Ticket | null>(null)

  // Edit dialog
  const [editando, setEditando] = useState<Ticket | null>(null)
  const [editForm, setEditForm] = useState({ fechaHoraIngreso: "", estadoTicket: "" })
  const [editSaving, setEditSaving] = useState(false)

  const load = async () => {
    try {
      const [t, v, u, e, a, p] = await Promise.all([
        ticketsApi.list(),
        vehiclesApi.list(),
        usersApi.list(),
        spacesApi.list(),
        asignacionesApi.list().catch(() => []),
        personsApi.list(),
      ])
      setTickets(t || [])
      setVehicles(v || [])
      setUsers(u || [])
      setEspacios(e || [])
      setAssignments(a || [])
      setPersons(p || [])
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

  const personMap = useMemo(() => {
    const m = new Map<string, Person>()
    for (const p of persons) m.set(p.id, p)
    return m
  }, [persons])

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

        const p = personMap.get(t.idUsuario)
        const u = userMap.get(t.idUsuario)
        const propName = p ? `${p.firstName} ${p.lastName}` : ((t.idUsuario && u?.username) || t.idUsuario?.slice(0, 8) || "—")
        if (propName.toLowerCase().includes(q)) return true

        const v = vehicleMap.get(t.idVehiculo) || t.vehiculo
        if (v && [v.placa, v.marca, v.modelo, v.color].some((f) => f?.toLowerCase().includes(q))) return true

        if (t.idVehiculo?.toLowerCase().includes(q)) return true
        if (t.ccPlaca?.toLowerCase().includes(q)) return true

        const empName = t.idEmpleado ? (userMap.get(t.idEmpleado)?.username || t.idEmpleado?.slice(0, 8) || "—") : ""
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

    const activeEmpleadoId = profile?.id || users[0]?.idPerson || ""

    setSaving(true)
    try {
      await ticketsApi.create({
        idEspacio: form.idEspacio,
        idUsuario: form.idUsuario,
        idVehiculo: form.idVehiculo,
        fechaHoraIngreso: new Date().toISOString(),
        idEmpleado: activeEmpleadoId,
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
    const ticketId = cobrando.idTicket || cobrando.id
    if (!ticketId) return
    setCobrandoLoading(true)
    try {
      await ticketsApi.cobrar(ticketId, {
        fechaHoraSalida: new Date().toISOString(),
        metodoPago: cobrandoMetodo,
        descuento: cobrandoDescuento ? parseFloat(cobrandoDescuento) : undefined,
        observaciones: cobrandoObs || undefined,
      })
      toast.success("Ticket cobrado")
      setCobrando(null)
      setCobrandoMetodo("efectivo")
      setCobrandoDescuento("")
      setCobrandoObs("")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al cobrar")
    } finally {
      setCobrandoLoading(false)
    }
  }

  const handleAnular = async (ticket: Ticket) => {
    if (!confirm("¿Estás seguro de anular este ticket?")) return
    const ticketId = ticket.idTicket || ticket.id
    if (!ticketId) return
    try {
      await ticketsApi.anular(ticketId)
      toast.success("Ticket anulado")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al anular")
    }
  }

  const handleEliminar = async (ticket: Ticket) => {
    if (!confirm("¿Estás seguro de eliminar este ticket permanentemente?")) return
    const ticketId = ticket.idTicket || ticket.id
    if (!ticketId) return
    try {
      await ticketsApi.delete(ticketId)
      toast.success("Ticket eliminado")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al eliminar")
    }
  }

  const handleEdit = async () => {
    if (!editando) return
    const ticketId = editando.idTicket || editando.id
    if (!ticketId) return
    setEditSaving(true)
    try {
      await ticketsApi.update(ticketId, {
        fechaHoraIngreso: editForm.fechaHoraIngreso || undefined,
        estadoTicket: editForm.estadoTicket as Ticket["estadoTicket"] || undefined,
      })
      toast.success("Ticket actualizado")
      setEditando(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al actualizar ticket")
    } finally {
      setEditSaving(false)
    }
  }

  const openEdit = (ticket: Ticket) => {
    setEditForm({
      fechaHoraIngreso: ticket.fechaHoraIngreso ? new Date(ticket.fechaHoraIngreso).toISOString().slice(0, 16) : "",
      estadoTicket: ticket.estadoTicket || "activo",
    })
    setEditando(ticket)
  }

  const resetForm = () => {
    setForm(INITIAL_FORM)
    setFormErrors("")
  }

  const set = (field: string, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === "idUsuario") next.idVehiculo = ""
      return next
    })
    setFormErrors("")
  }

  const availableVehicles = useMemo(() => {
    if (!form.idUsuario) return []
    const vehicleIds = userVehicleIds.get(form.idUsuario) || []
    return vehicleIds.map((vid) => vehicleMap.get(vid)).filter(Boolean) as Vehicle[]
  }, [form.idUsuario, userVehicleIds, vehicleMap])

  return (
    <div className="space-y-6">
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
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Car className="h-5 w-5" />
                  Nuevo Ticket
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-5">
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2 pb-1">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10">
                      <UserIcon className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <h3 className="text-sm font-semibold">Propietario y vehículo</h3>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs font-medium text-muted-foreground">Propietario *</Label>
                      <Select value={form.idUsuario} onValueChange={(v) => v && set("idUsuario", v)}>
                        <SelectTrigger>
                          {(() => {
                            if (!form.idUsuario) return <SelectValue placeholder="Seleccionar..." />
                            const p = personMap.get(form.idUsuario)
                            if (p) return `${p.firstName} ${p.lastName}`
                            const u = userMap.get(form.idUsuario)
                            return u ? u.username : (form.idUsuario?.slice(0, 8) || "")
                          })()}
                        </SelectTrigger>
                        <SelectContent>
                          {activeUsers.length === 0 ? (
                            <div className="p-2 text-sm text-muted-foreground text-center">No hay usuarios activos</div>
                          ) : (
                            activeUsers.map((u) => {
                              const p = personMap.get(u.idPerson)
                              return (
                                <SelectItem key={u.idPerson} value={u.idPerson}>
                                  <span className="flex items-center gap-2">
                                    <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                                    {p ? `${p.firstName} ${p.lastName}` : u.username}
                                  </span>
                                </SelectItem>
                              )
                            })
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-medium text-muted-foreground">Vehículo *</Label>
                      <Select
                        value={form.idVehiculo}
                        onValueChange={(v) => v && set("idVehiculo", v)}
                        disabled={!form.idUsuario}
                      >
                        <SelectTrigger>
                          {(() => {
                            if (!form.idUsuario) return <SelectValue placeholder="Primero el propietario" />
                            if (!form.idVehiculo) return <SelectValue placeholder="Seleccionar..." />
                            const v = vehicleMap.get(form.idVehiculo)
                            return v ? `${v.placa} — ${v.marca} ${v.modelo}` : (form.idVehiculo?.slice(0, 8) || "")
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
                  </div>
                </div>

                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2 pb-1">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 dark:bg-emerald-900/30">
                      <ParkingCircle className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <h3 className="text-sm font-semibold">Ubicación</h3>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-medium text-muted-foreground">Espacio *</Label>
                    <Select value={form.idEspacio} onValueChange={(v) => v && set("idEspacio", v)}>
                      <SelectTrigger className="w-full">
                        {(() => {
                          if (!form.idEspacio) return <SelectValue placeholder="Seleccionar..." />
                          const e = espacioMap.get(form.idEspacio)
                          return e ? `${e.codigo} - ${tipoEspacioLabel[e.tipo] || e.tipo} (${e.nombreZona || e.idZona?.slice(0, 8) || "Sin zona"})` : (form.idEspacio?.slice(0, 8) || "")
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["todos", "activo", "pagado", "anulado"] as const).map((e) => {
            const active = filterEstado === e
            const cfg = e === "todos" ? { label: "Todos", color: "" } : estadoConfig[e]
            const count = e === "todos" ? counts.total : (counts.byEstado[e] || 0)
            return (
              <button
                key={e}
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
            placeholder="Buscar por espacio, propietario, placa, vehículo..."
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
                <TableHead className="w-36">Acciones</TableHead>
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
                        <p className="mt-2 font-medium text-sm">No se encontraron tickets</p>
                        <p className="text-xs text-muted-foreground">Prueba ajustando los filtros de búsqueda</p>
                      </>
                    ) : (
                      <>
                        <Car className="mx-auto h-8 w-8 text-muted-foreground/50" />
                        <p className="mt-2 font-medium text-sm">No hay tickets registrados</p>
                        <p className="text-xs text-muted-foreground">Registra un nuevo ticket de ingreso</p>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtrados.map((t) => {
                  const espacio = espacioMap.get(t.idEspacio) || t.espacio
                  const v = vehicleMap.get(t.idVehiculo) || t.vehiculo
                  const u = userMap.get(t.idUsuario)
                  const p = personMap.get(t.idUsuario)
                  const propName = p ? `${p.firstName} ${p.lastName}` : (u ? u.username : (t.idUsuario ? `Cliente #${t.idUsuario.slice(0, 6)}` : "Sin asignar"))
                  const ticketRef = (t.idTicket || t.id || "").slice(0, 6).toUpperCase()
                  const cfg = estadoConfig[t.estadoTicket || "activo"] || estadoConfig.activo
                  const valor = Number(t.valorRecaudado || t.total || 0)

                  return (
                    <TableRow key={t.idTicket || t.id} className="group">
                      <TableCell className="hidden sm:table-cell">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200 shrink-0">
                            <Car className="h-4 w-4" />
                          </div>
                          {ticketRef && (
                            <span className="font-mono text-xs font-semibold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                              #{ticketRef}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-sm leading-tight">
                            {espacio ? espacio.codigo : (t.idEspacio ? `Espacio #${t.idEspacio.slice(0, 6)}` : "Sin asignar")}
                          </span>
                          <span className="text-xs text-muted-foreground leading-tight">
                            {espacio ? (
                              <>
                                {tipoEspacioLabel[espacio.tipo] || espacio.tipo}
                                {espacio.nombreZona && ` · ${espacio.nombreZona}`}
                              </>
                            ) : (
                              "No especificado"
                            )}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200 shrink-0">
                            <UserIcon className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-sm font-medium">{propName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-mono font-semibold text-sm leading-tight">
                            {v ? v.placa : (t.ccPlaca || (t.idVehiculo ? `Placa #${t.idVehiculo.slice(0, 6)}` : "Sin registrar"))}
                          </span>
                          <span className="text-xs text-muted-foreground leading-tight">
                            {v ? `${v.marca} ${v.modelo}` : (t.tipoVehiculo ? `Tipo: ${t.tipoVehiculo}` : "Sin información")}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
                          <span>{new Date(t.fechaHoraIngreso).toLocaleDateString("es-ES", {
                            day: "2-digit", month: "short", year: "numeric",
                            hour: "2-digit", minute: "2-digit"
                          })}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                          ${valor.toFixed(2)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge className={cfg.color}>{cfg.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-all duration-200">
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => setViendo(t)}
                            title="Ver detalle"
                            className="h-8 w-8 text-blue-500 hover:text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/30"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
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
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => openEdit(t)}
                            title="Editar"
                            className="h-8 w-8 text-amber-500 hover:text-amber-500 hover:bg-amber-100 dark:hover:bg-amber-900/30"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {!isRecaudador && (
                            <Button
                              variant="ghost" size="icon"
                              onClick={() => handleEliminar(t)}
                              title="Eliminar"
                              className="h-8 w-8 text-red-600 hover:text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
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

      {/* ── Dialogo Cobrar ──────────────────────────────────────── */}
      <Dialog open={!!cobrando} onOpenChange={(v) => {
        if (!v) {
          setCobrando(null)
          setCobrandoMetodo("efectivo")
          setCobrandoDescuento("")
          setCobrandoObs("")
        }
      }}>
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
            const p = personMap.get(cobrando.idUsuario)
            const u = userMap.get(cobrando.idUsuario)
            const propName = p ? `${p.firstName} ${p.lastName}` : ((cobrando.idUsuario && u?.username) || cobrando.idUsuario?.slice(0, 8) || "—")
            const montoTotal = Number(cobrando.valorRecaudado || cobrando.total || 0)
            const descuentoNum = cobrandoDescuento ? parseFloat(cobrandoDescuento) : 0
            const montoFinal = Math.max(0, montoTotal - descuentoNum)
            return (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{propName}</p>
                    <p className="font-mono font-semibold text-sm">{v?.placa || cobrando.idVehiculo?.slice(0, 8) || "—"}</p>
                  </div>
                  <Badge className="bg-blue-100 text-blue-800">Activo</Badge>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Espacio:</span> {espacio?.codigo || cobrando.idEspacio?.slice(0, 8) || "—"}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Ingreso:</span>{" "}
                    {new Date(cobrando.fechaHoraIngreso).toLocaleDateString("es-ES", {
                      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Método de pago</Label>
                  <Select value={cobrandoMetodo} onValueChange={(v) => v && setCobrandoMetodo(v as MetodoPago)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {metodoPagoOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Descuento ($)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.50"
                    placeholder="0.00"
                    value={cobrandoDescuento}
                    onChange={(e) => setCobrandoDescuento(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Observaciones</Label>
                  <Textarea
                    placeholder="Notas sobre el cobro..."
                    value={cobrandoObs}
                    onChange={(e) => setCobrandoObs(e.target.value)}
                    rows={2}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-center">
                <p className="text-xs text-muted-foreground">Total a cobrar</p>
                <p className="text-2xl font-bold text-emerald-600">
                  ${montoFinal.toFixed(2)}
                </p>
                {descuentoNum > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Subtotal: ${montoTotal.toFixed(2)} · Descuento: -${descuentoNum.toFixed(2)}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => {
                  setCobrando(null)
                  setCobrandoMetodo("efectivo")
                  setCobrandoDescuento("")
                  setCobrandoObs("")
                }} disabled={cobrandoLoading}>
                  Cancelar
                </Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleCobrar} disabled={cobrandoLoading}>
                  {cobrandoLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <DollarSign className="mr-1 h-4 w-4" />
                  Cobrar ${montoFinal.toFixed(2)}
                </Button>
              </div>
            </div>
          )})()}
        </DialogContent>
      </Dialog>

      {/* ── Dialogo Detalle ─────────────────────────────────────── */}
      <Dialog open={!!viendo} onOpenChange={(v) => { if (!v) setViendo(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-blue-500" />
              Detalle del ticket
            </DialogTitle>
          </DialogHeader>

          {viendo && (() => {
            const espacio = espacioMap.get(viendo.idEspacio) || viendo.espacio
            const v = vehicleMap.get(viendo.idVehiculo) || viendo.vehiculo
            const u = userMap.get(viendo.idUsuario)
            const p = personMap.get(viendo.idUsuario)
            const emp = viendo.idEmpleado ? userMap.get(viendo.idEmpleado) : null
            const rec = viendo.idRecaudador ? userMap.get(viendo.idRecaudador) : null
            const cfg = estadoConfig[viendo.estadoTicket || "activo"] || estadoConfig.activo
            const valor = Number(viendo.valorRecaudado || 0)

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-muted-foreground bg-muted px-2 py-1 rounded">
                    #{(viendo.idTicket || viendo.id || "").slice(0, 8).toUpperCase()}
                  </span>
                  <Badge className={cfg.color}>{cfg.label}</Badge>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <span className="text-muted-foreground text-xs">Propietario</span>
                    <p className="font-medium">{p ? `${p.firstName} ${p.lastName}` : (u ? u.username : viendo.idUsuario?.slice(0, 8))}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground text-xs">Vehículo</span>
                    <p className="font-mono font-semibold">{v?.placa || viendo.ccPlaca || "—"}</p>
                    <p className="text-xs text-muted-foreground">{v ? `${v.marca} ${v.modelo} (${v.color})` : viendo.tipoVehiculo || ""}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground text-xs">Espacio</span>
                    <p className="font-medium">{espacio ? `${espacio.codigo} — ${tipoEspacioLabel[espacio.tipo] || espacio.tipo}` : viendo.idEspacio?.slice(0, 8)}</p>
                    {espacio?.nombreZona && <p className="text-xs text-muted-foreground">{espacio.nombreZona}</p>}
                  </div>
                  <div className="space-y-1">
                    <span className="text-muted-foreground text-xs">Empleado</span>
                    <p className="font-medium">{emp ? emp.username : viendo.idEmpleado?.slice(0, 8) || "—"}</p>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <span className="text-muted-foreground text-xs flex items-center gap-1"><Calendar className="h-3 w-3" /> Ingreso</span>
                    <p className="font-medium">{new Date(viendo.fechaHoraIngreso).toLocaleDateString("es-ES", {
                      day: "2-digit", month: "long", year: "numeric",
                      hour: "2-digit", minute: "2-digit"
                    })}</p>
                  </div>
                  {viendo.fechaHoraSalida && (
                    <div className="space-y-1">
                      <span className="text-muted-foreground text-xs flex items-center gap-1"><Clock className="h-3 w-3" /> Salida</span>
                      <p className="font-medium">{new Date(viendo.fechaHoraSalida).toLocaleDateString("es-ES", {
                        day: "2-digit", month: "long", year: "numeric",
                        hour: "2-digit", minute: "2-digit"
                      })}</p>
                    </div>
                  )}
                  {viendo.metodoPago && (
                    <div className="space-y-1">
                      <span className="text-muted-foreground text-xs">Método de pago</span>
                      <p className="font-medium capitalize">{viendo.metodoPago}</p>
                    </div>
                  )}
                  {viendo.idRecaudador && (
                    <div className="space-y-1">
                      <span className="text-muted-foreground text-xs">Recaudador</span>
                      <p className="font-medium">{rec ? rec.username : viendo.idRecaudador?.slice(0, 8)}</p>
                    </div>
                  )}
                </div>

                {viendo.descuento != null && Number(viendo.descuento) > 0 && (
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-sm">
                    <p className="text-muted-foreground">Descuento: <span className="font-semibold text-amber-600">-${Number(viendo.descuento).toFixed(2)}</span></p>
                  </div>
                )}

                {viendo.observaciones && (
                  <div className="rounded-lg bg-muted/50 p-3 text-sm">
                    <p className="text-muted-foreground text-xs mb-1">Observaciones</p>
                    <p>{viendo.observaciones}</p>
                  </div>
                )}

                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-center">
                  <p className="text-xs text-muted-foreground">Total recaudado</p>
                  <p className="text-2xl font-bold text-emerald-600">${valor.toFixed(2)}</p>
                </div>

                <div className="flex justify-end">
                  <Button variant="outline" onClick={() => setViendo(null)}>Cerrar</Button>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* ── Dialogo Editar ──────────────────────────────────────── */}
      <Dialog open={!!editando} onOpenChange={(v) => { if (!v) setEditando(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-amber-500" />
              Editar ticket
            </DialogTitle>
          </DialogHeader>

          {editando && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                    #{(editando.idTicket || editando.id || "").slice(0, 8).toUpperCase()}
                  </span>
                  <Badge className={estadoConfig[editando.estadoTicket || "activo"]?.color}>
                    {estadoConfig[editando.estadoTicket || "activo"]?.label}
                  </Badge>
                </div>
                <p className="text-sm">
                  <span className="text-muted-foreground">Vehículo:</span>{" "}
                  <span className="font-mono font-semibold">{editando.ccPlaca || "—"}</span>
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Fecha/hora de ingreso</Label>
                  <Input
                    type="datetime-local"
                    value={editForm.fechaHoraIngreso}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, fechaHoraIngreso: e.target.value }))}
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Estado</Label>
                  <Select
                    value={editForm.estadoTicket}
                    onValueChange={(v) => v && setEditForm((prev) => ({ ...prev, estadoTicket: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="activo">Activo</SelectItem>
                      <SelectItem value="pagado">Pagado</SelectItem>
                      <SelectItem value="anulado">Anulado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditando(null)} disabled={editSaving}>
                  Cancelar
                </Button>
                <Button onClick={handleEdit} disabled={editSaving}>
                  {editSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar cambios
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
