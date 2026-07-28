# Despliegue de Parqueadero en Kubernetes con Minikube

**Universidad de las Fuerzas Armadas ESPE**  
**Aplicaciones Distribuidas — Parcial 3**  
**Docente: Geovanny Cudco**

---

## Arquitectura del Sistema

```
Internet → Ingress (NGINX) → Kong Gateway → Microservicios → PostgreSQL
                                          ↘ RabbitMQ ← Audit
```

### Microservicios desplegados

| Servicio  | Puerto | Tecnología  |
| --------- | ------ | ----------- |
| usuarios  | 3001   | Node.js     |
| vehiculos | 3000   | Node.js     |
| zonas     | 8080   | Spring Boot |
| reservas  | 3002   | Node.js     |
| tickets   | 3004   | Node.js     |
| docs      | 3003   | Node.js     |
| audit     | 3005   | Node.js     |
| kong      | 8000   | API Gateway |
| postgres  | 5432   | PostgreSQL  |
| rabbitmq  | 5672   | RabbitMQ    |
| frontend  | 5173   | React/Nginx |

---

## Requisitos previos

- Windows 11
- Docker Desktop instalado y corriendo
- Minikube instalado (`winget install Kubernetes.minikube`)
- kubectl instalado (`winget install -e --id Kubernetes.kubectl`)

Verificar instalaciones:

```bash
minikube version
kubectl version --client
```

---

## Paso 4 — Instalación (primera vez)

### 4.1 Iniciar el clúster

```bash
minikube start --driver=docker
```

### 4.2 Habilitar Ingress

```bash
minikube addons enable ingress
```

Verificar que está corriendo:

```bash
kubectl get pods -n ingress-nginx
```

---

## Paso 5 — Crear los manifiestos YAML

Crear la carpeta `k8s/` dentro del proyecto. Todos los archivos van ahí.

### `k8s/1namespace.yml`

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: parqueadero-ns
```

---

### `k8s/2secret.yml`

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: parqueadero-secret
  namespace: parqueadero-ns
type: Opaque
stringData:
  DB_USER: "postgres"
  DB_PASSWORD: "tu_password"
  DB_NAME: "tu_db_name"
  JWT_SECRET: "tu_jwt_secret"
  REFRESH_JWT_SECRET: "tu_refresh_secret"
  SERVICE_JWT_TOKEN: "tu_service_token"
```

> `stringData` permite escribir texto plano — Kubernetes lo convierte a base64 automáticamente.

---

### `k8s/3postgres.yml`

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: postgres-pvc
  namespace: parqueadero-ns
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: postgres
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: postgres
  template:
    metadata:
      labels:
        app: postgres
    spec:
      containers:
        - name: postgres
          image: postgres:15
          ports:
            - containerPort: 5432
          env:
            - name: POSTGRES_USER
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: POSTGRES_DB
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
          volumeMounts:
            - mountPath: /var/lib/postgresql/data
              name: postgres-storage
      volumes:
        - name: postgres-storage
          persistentVolumeClaim:
            claimName: postgres-pvc
---
apiVersion: v1
kind: Service
metadata:
  name: postgres-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: postgres
  ports:
    - port: 5432
      targetPort: 5432
  type: ClusterIP
```

---

### `k8s/4rabbitmq.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rabbitmq
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: rabbitmq
  template:
    metadata:
      labels:
        app: rabbitmq
    spec:
      containers:
        - name: rabbitmq
          image: rabbitmq:3-management
          ports:
            - containerPort: 5672
            - containerPort: 15672
          env:
            - name: RABBITMQ_DEFAULT_USER
              value: "audit_user"
            - name: RABBITMQ_DEFAULT_PASS
              value: "audit_pass"
---
apiVersion: v1
kind: Service
metadata:
  name: rabbitmq-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: rabbitmq
  ports:
    - name: amqp
      port: 5672
      targetPort: 5672
    - name: management
      port: 15672
      targetPort: 15672
  type: ClusterIP
```

---

### `k8s/5usuarios.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: usuarios
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: usuarios
  template:
    metadata:
      labels:
        app: usuarios
    spec:
      containers:
        - name: usuarios
          image: parqueadero/usuarios:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 3001
          env:
            - name: PORT
              value: "3001"
            - name: DB_HOST
              value: "postgres-svc"
            - name: DB_PORT
              value: "5432"
            - name: DB_USERNAME
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: DB_DATABASE
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: JWT_SECRET
            - name: REFRESH_JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: REFRESH_JWT_SECRET
            - name: RABBITMQ_HOST
              value: "rabbitmq-svc"
            - name: RABBITMQ_PORT
              value: "5672"
            - name: RABBITMQ_USER
              value: "audit_user"
            - name: RABBITMQ_PASSWORD
              value: "audit_pass"
            - name: RABBITMQ_QUEUE
              value: "audit_queue"
            - name: RABBITMQ_EXCHANGE
              value: "audit_exchange"
            - name: RABBITMQ_ROUTING_KEY
              value: "audit.event"
---
apiVersion: v1
kind: Service
metadata:
  name: usuarios-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: usuarios
  ports:
    - port: 3001
      targetPort: 3001
  type: ClusterIP
```

---

### `k8s/6vehiculos.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: vehiculos
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: vehiculos
  template:
    metadata:
      labels:
        app: vehiculos
    spec:
      containers:
        - name: vehiculos
          image: parqueadero/vehiculos:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 3000
          env:
            - name: PORT
              value: "3000"
            - name: DB_HOST
              value: "postgres-svc"
            - name: DB_PORT
              value: "5432"
            - name: DB_USUARIO
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: DB_CONTRASENA
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: DB_NOMBRE
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: JWT_SECRET
            - name: USUARIOS_API_URL
              value: "http://usuarios-svc:3001/users"
            - name: TICKETS_API_URL
              value: "http://tickets-svc:3004/tickets"
            - name: SERVICE_JWT_TOKEN
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: SERVICE_JWT_TOKEN
            - name: RABBITMQ_HOST
              value: "rabbitmq-svc"
            - name: RABBITMQ_PORT
              value: "5672"
            - name: RABBITMQ_USER
              value: "audit_user"
            - name: RABBITMQ_PASSWORD
              value: "audit_pass"
            - name: RABBITMQ_QUEUE
              value: "audit_queue"
            - name: RABBITMQ_EXCHANGE
              value: "audit_exchange"
            - name: RABBITMQ_ROUTING_KEY
              value: "audit.event"
---
apiVersion: v1
kind: Service
metadata:
  name: vehiculos-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: vehiculos
  ports:
    - port: 3000
      targetPort: 3000
  type: ClusterIP
```

---

### `k8s/7zonas.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: zonas
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: zonas
  template:
    metadata:
      labels:
        app: zonas
    spec:
      containers:
        - name: zonas
          image: parqueadero/zonas:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 8080
          env:
            - name: DB_NAME
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
            - name: SPRING_DATASOURCE_URL
              value: "jdbc:postgresql://postgres-svc:5432/$(DB_NAME)"
            - name: SPRING_DATASOURCE_USERNAME
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: SPRING_DATASOURCE_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: SPRING_JPA_HIBERNATE_DDL_AUTO
              value: "update"
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: JWT_SECRET
            - name: USUARIOS_API_URL
              value: "http://usuarios-svc:3001/users"
---
apiVersion: v1
kind: Service
metadata:
  name: zonas-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: zonas
  ports:
    - port: 8080
      targetPort: 8080
  type: ClusterIP
```

---

### `k8s/8reservas.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: reservas
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: reservas
  template:
    metadata:
      labels:
        app: reservas
    spec:
      containers:
        - name: reservas
          image: parqueadero/reservas:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 3002
          env:
            - name: PORT
              value: "3002"
            - name: DB_HOST
              value: "postgres-svc"
            - name: DB_PORT
              value: "5432"
            - name: DB_USERNAME
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: DB_DATABASE
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: JWT_SECRET
            - name: SERVICE_JWT_TOKEN
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: SERVICE_JWT_TOKEN
            - name: VEHICULOS_API_URL
              value: "http://vehiculos-svc:3000/vehiculos"
            - name: USUARIOS_API_URL
              value: "http://usuarios-svc:3001/users"
---
apiVersion: v1
kind: Service
metadata:
  name: reservas-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: reservas
  ports:
    - port: 3002
      targetPort: 3002
  type: ClusterIP
```

---

### `k8s/9tickets.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: tickets
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: tickets
  template:
    metadata:
      labels:
        app: tickets
    spec:
      containers:
        - name: tickets
          image: parqueadero/tickets:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 3004
          env:
            - name: PORT
              value: "3004"
            - name: DB_HOST
              value: "postgres-svc"
            - name: DB_PORT
              value: "5432"
            - name: DB_USERNAME
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: DB_DATABASE
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: JWT_SECRET
            - name: SERVICE_JWT_TOKEN
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: SERVICE_JWT_TOKEN
            - name: VEHICULOS_API_URL
              value: "http://vehiculos-svc:3000/vehiculos"
            - name: USUARIOS_API_URL
              value: "http://usuarios-svc:3001/users"
            - name: ESPACIOS_API_URL
              value: "http://zonas-svc:8080/api/v1/espacios"
            - name: RABBITMQ_HOST
              value: "rabbitmq-svc"
            - name: RABBITMQ_PORT
              value: "5672"
            - name: RABBITMQ_USER
              value: "audit_user"
            - name: RABBITMQ_PASSWORD
              value: "audit_pass"
            - name: RABBITMQ_QUEUE
              value: "audit_queue"
            - name: RABBITMQ_EXCHANGE
              value: "audit_exchange"
            - name: RABBITMQ_ROUTING_KEY
              value: "audit.event"
---
apiVersion: v1
kind: Service
metadata:
  name: tickets-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: tickets
  ports:
    - port: 3004
      targetPort: 3004
  type: ClusterIP
```

---

### `k8s/10docs.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: docs
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: docs
  template:
    metadata:
      labels:
        app: docs
    spec:
      containers:
        - name: docs
          image: parqueadero/docs:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 3003
          env:
            - name: PORT
              value: "3003"
---
apiVersion: v1
kind: Service
metadata:
  name: docs-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: docs
  ports:
    - port: 3003
      targetPort: 3003
  type: ClusterIP
```

---

### `k8s/11audit.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: audit
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: audit
  template:
    metadata:
      labels:
        app: audit
    spec:
      containers:
        - name: audit
          image: parqueadero/audit:latest
          imagePullPolicy: Never
          ports:
            - containerPort: 3005
          env:
            - name: PORT
              value: "3005"
            - name: DB_HOST
              value: "postgres-svc"
            - name: DB_PORT
              value: "5432"
            - name: DB_USER
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_USER
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_PASSWORD
            - name: DB_NAME
              valueFrom:
                secretKeyRef:
                  name: parqueadero-secret
                  key: DB_NAME
            - name: RABBITMQ_HOST
              value: "rabbitmq-svc"
            - name: RABBITMQ_PORT
              value: "5672"
            - name: RABBITMQ_USER
              value: "audit_user"
            - name: RABBITMQ_PASSWORD
              value: "audit_pass"
            - name: RABBITMQ_QUEUE
              value: "audit_queue"
            - name: RABBITMQ_EXCHANGE
              value: "audit_exchange"
            - name: RABBITMQ_ROUTING_KEY
              value: "audit.event"
---
apiVersion: v1
kind: Service
metadata:
  name: audit-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: audit
  ports:
    - port: 3005
      targetPort: 3005
  type: ClusterIP
```

---

### `k8s/12kong-config.yml`

ConfigMap que convierte el `gateway/kong.yml` con nombres de servicios de Kubernetes.

> Ver archivo en el repositorio: `k8s/12kong-config.yml`

---

### `k8s/13kong.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: kong
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: kong
  template:
    metadata:
      labels:
        app: kong
    spec:
      containers:
        - name: kong
          image: kong:latest
          ports:
            - containerPort: 8000
            - containerPort: 8001
          env:
            - name: KONG_DATABASE
              value: "off"
            - name: KONG_DECLARATIVE_CONFIG
              value: "/usr/local/kong/declarative/kong.yml"
            - name: KONG_PROXY_ACCESS_LOG
              value: "/dev/stdout"
            - name: KONG_ADMIN_ACCESS_LOG
              value: "/dev/stdout"
            - name: KONG_PROXY_ERROR_LOG
              value: "/dev/stderr"
            - name: KONG_ADMIN_ERROR_LOG
              value: "/dev/stderr"
            - name: KONG_ADMIN_LISTEN
              value: "0.0.0.0:8001"
            - name: KONG_DNS_ORDER
              value: "AAAA,A"
          volumeMounts:
            - name: kong-config-volume
              mountPath: /usr/local/kong/declarative
      volumes:
        - name: kong-config-volume
          configMap:
            name: kong-config
---
apiVersion: v1
kind: Service
metadata:
  name: kong-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: kong
  ports:
    - name: proxy
      port: 8000
      targetPort: 8000
    - name: admin
      port: 8001
      targetPort: 8001
  type: ClusterIP
```

---

### `k8s/14frontend.yml`

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: frontend
  namespace: parqueadero-ns
spec:
  replicas: 1
  selector:
    matchLabels:
      app: frontend
  template:
    metadata:
      labels:
        app: frontend
    spec:
      containers:
        - name: frontend
          image: parqueadero/frontend:v2
          imagePullPolicy: Never
          ports:
            - containerPort: 5173
---
apiVersion: v1
kind: Service
metadata:
  name: frontend-svc
  namespace: parqueadero-ns
spec:
  selector:
    app: frontend
  ports:
    - port: 5173
      targetPort: 5173
  type: ClusterIP
```

---

### `k8s/15ingress.yml`

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: parqueadero-ingress
  namespace: parqueadero-ns
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
spec:
  ingressClassName: nginx
  rules:
    - host: parqueadero.local
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: frontend-svc
                port:
                  number: 5173
    - host: api.parqueadero.local
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: kong-svc
                port:
                  number: 8000
```

---

## Paso 6 — Construir imágenes Docker

```bash
cd "D:\ESPE\SEPTIMO SEMESTRE\DISTRIBUIDAS\PARCIAL 3\parqueadero"

docker build -t parqueadero/usuarios:latest ./usuarios
docker build -t parqueadero/vehiculos:latest ./vehiculos
docker build -t parqueadero/zonas:latest ./zonas
docker build -t parqueadero/reservas:latest ./reservas
docker build -t parqueadero/tickets:latest ./tickets
docker build -t parqueadero/docs:latest ./docs-service
docker build -t parqueadero/audit:latest ./ms-audit
docker build -t parqueadero/frontend:v2 ./frontend
```

---

## Paso 7 — Cargar imágenes en Minikube

```bash
minikube image load parqueadero/usuarios:latest
minikube image load parqueadero/vehiculos:latest
minikube image load parqueadero/zonas:latest
minikube image load parqueadero/reservas:latest
minikube image load parqueadero/tickets:latest
minikube image load parqueadero/docs:latest
minikube image load parqueadero/audit:latest
minikube image load parqueadero/frontend:v2
```

> `minikube image load` copia las imágenes de Docker Desktop al Docker interno de Minikube.

---

## Paso 8 — Aplicar los manifiestos

```bash

kubectl apply -f k8s/1namespace.yml
kubectl apply -f k8s/2secret.yml
kubectl apply -f k8s/3postgres.yml
kubectl apply -f k8s/4rabbitmq.yml
kubectl apply -f k8s/5usuarios.yml
kubectl apply -f k8s/6vehiculos.yml
kubectl apply -f k8s/7zonas.yml
kubectl apply -f k8s/8reservas.yml
kubectl apply -f k8s/9tickets.yml
kubectl apply -f k8s/10docs.yml
kubectl apply -f k8s/11audit.yml
kubectl apply -f k8s/12kong-config.yml
kubectl apply -f k8s/13kong.yml
kubectl apply -f k8s/14frontend.yml
kubectl apply -f k8s/15ingress.yml
```

Verificar que todo esté corriendo:

```bash
kubectl get pods -n parqueadero-ns
```

Todos deben mostrar `Running`.

---

## Paso 9 — Configurar el archivo hosts

Obtener la IP de Minikube:

```bash
minikube ip
```

Abrir el archivo hosts **como Administrador**:

```bash
notepad C:\Windows\System32\drivers\etc\hosts
```

Agregar al final (reemplazar `192.168.49.2` con tu IP):

```
192.168.49.2  parqueadero.local
192.168.49.2  api.parqueadero.local
```

---

## Acceder a la aplicación

### Cada vez que prendas la computadora

**Paso 1 — Terminal normal:**

```bash
minikube start --driver=docker
```

**Paso 2 — Verificar pods:**

```bash
kubectl get pods -n parqueadero-ns
```

Espera que todos digan `Running`.

**Paso 3 — Terminal como Administrador (mantener abierta):**

```bash
minikube tunnel
```

**Paso 4 — Terminal normal (mantener abierta):**

```bash
kubectl port-forward -n parqueadero-ns svc/frontend-svc 8080:5173
```

**Paso 5 — Abrir el navegador:**

- Frontend → <http://localhost:8080>
- API Gateway → <http://localhost:8000> (requiere otro port-forward)

### Port-forward para el API

```bash
kubectl port-forward -n parqueadero-ns svc/kong-svc 8000:8000
```

Endpoints disponibles:

| Ruta                                  | Servicio                |
| ------------------------------------- | ----------------------- |
| <http://localhost:8000/api/usuarios>  | Usuarios                |
| <http://localhost:8000/api/vehiculos> | Vehículos               |
| <http://localhost:8000/api/zonas>     | Zonas                   |
| <http://localhost:8000/api/espacios>  | Espacios                |
| <http://localhost:8000/api/reservas>  | Reservas (asignaciones) |
| <http://localhost:8000/api/tickets>   | Tickets                 |
| <http://localhost:8000/api/audit>     | Auditoría               |

---

## Comandos útiles

```bash
# Ver todos los pods
kubectl get pods -n parqueadero-ns

# Ver logs de un servicio
kubectl logs -n parqueadero-ns deployment/usuarios

# Ver todos los recursos del namespace
kubectl get all -n parqueadero-ns

# Abrir el dashboard visual
minikube dashboard

# Ver el ingress
kubectl get ingress -n parqueadero-ns

# Reiniciar un deployment
kubectl rollout restart deployment/usuarios -n parqueadero-ns

# Eliminar todo (limpiar)
minikube delete --all
```

---

## Conceptos aprendidos

| Concepto                   | Descripción                                              |
| -------------------------- | -------------------------------------------------------- |
| **Namespace**              | Espacio lógico para aislar recursos                      |
| **Secret**                 | Almacena credenciales de forma segura (base64)           |
| **PersistentVolumeClaim**  | Volumen persistente para que los datos no se pierdan     |
| **Deployment**             | Gestiona la creación y actualización de Pods             |
| **Service (ClusterIP)**    | Expone un Pod internamente dentro del clúster            |
| **ConfigMap**              | Almacena archivos de configuración dentro del clúster    |
| **Ingress**                | Punto de entrada HTTP único con enrutamiento por dominio |
| **imagePullPolicy: Never** | Usa imagen local sin buscar en Docker Hub                |
| **minikube image load**    | Copia imagen de Docker Desktop a Minikube                |
| **port-forward**           | Acceso temporal a un servicio desde tu máquina local     |
