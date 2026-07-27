package ec.edu.espe.zonas.services.impl;

import ec.edu.espe.zonas.dtos.ZonaRequestDto;
import ec.edu.espe.zonas.dtos.ZonaResponseDto;
import ec.edu.espe.zonas.entidades.TipoZona;
import ec.edu.espe.zonas.entidades.Zona;
import ec.edu.espe.zonas.repositorios.EspacioRepositorio;
import ec.edu.espe.zonas.repositorios.ZonaRepositorio;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ZonaServicioImplTest {

    @Mock
    private ZonaRepositorio repositorioZona;

    @Mock
    private EspacioRepositorio repositorioEspacio;

    private ZonaServicioImpl service;

    private Zona zonaRegular;
    private Zona zonaVip;
    private UUID zonaId;

    @BeforeEach
    void setUp() {
        service = new ZonaServicioImpl(repositorioZona, repositorioEspacio);
        zonaId = UUID.randomUUID();

        zonaRegular = new Zona();
        zonaRegular.setId(zonaId);
        zonaRegular.setNombre("Zona Regular Test");
        zonaRegular.setCodigo("ZON-REG-01");
        zonaRegular.setDescripcion("Zona de prueba regular");
        zonaRegular.setTipo(TipoZona.REGULAR);
        zonaRegular.setCapacidad(20);
        zonaRegular.setEstado(1);
        zonaRegular.setFechaCreacion(LocalDateTime.now());

        zonaVip = new Zona();
        zonaVip.setId(UUID.randomUUID());
        zonaVip.setNombre("Zona VIP Test");
        zonaVip.setCodigo("ZON-VIP-01");
        zonaVip.setTipo(TipoZona.VIP);
        zonaVip.setCapacidad(10);
        zonaVip.setEstado(1);
        zonaVip.setFechaCreacion(LocalDateTime.now());
    }

    @Test
    void listarZonas_shouldReturnAllZonas() {
        when(repositorioZona.findAll()).thenReturn(Arrays.asList(zonaRegular, zonaVip));
        when(repositorioEspacio.contarOcupadosPorZonas(anyList()))
                .thenReturn(Arrays.asList(
                        new Object[]{zonaRegular.getId(), 5L},
                        new Object[]{zonaVip.getId(), 2L}
                ));

        List<ZonaResponseDto> result = service.listarZonas();

        assertEquals(2, result.size());
        assertEquals("Zona Regular Test", result.get(0).getNombre());
        assertTrue(result.get(0).getOcupacion() > 0);
    }

    @Test
    void listarZonas_shouldReturnEmptyList_whenNoZonas() {
        when(repositorioZona.findAll()).thenReturn(Collections.emptyList());

        List<ZonaResponseDto> result = service.listarZonas();

        assertTrue(result.isEmpty());
    }

    @Test
    void crearZona_shouldCreateRegularZona() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Nueva")
                .descripcion("Zona nueva regular")
                .tipo(TipoZona.REGULAR)
                .capacidad(15)
                .build();

        when(repositorioZona.existsByNombre("Zona Nueva")).thenReturn(false);
        when(repositorioZona.count()).thenReturn(1L);
        when(repositorioZona.existsByCodigo(anyString())).thenReturn(false);
        when(repositorioZona.save(any(Zona.class))).thenAnswer(inv -> {
            Zona z = inv.getArgument(0);
            z.setId(UUID.randomUUID());
            return z;
        });

        ZonaResponseDto result = service.crearZona(request);

        assertNotNull(result.getIdZona());
        assertEquals("Zona Nueva", result.getNombre());
        assertEquals(TipoZona.REGULAR, result.getTipo());
        assertEquals(15, result.getCapacidad());
        assertEquals(1, result.getEstado());
        assertNotNull(result.getCodigo());
        assertTrue(result.getCodigo().startsWith("ZON-"));
    }

    @Test
    void crearZona_shouldCreateVipZona() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona VIP Nueva")
                .descripcion("Zona VIP")
                .tipo(TipoZona.VIP)
                .capacidad(10)
                .build();

        when(repositorioZona.existsByNombre("Zona VIP Nueva")).thenReturn(false);
        when(repositorioZona.count()).thenReturn(5L);
        when(repositorioZona.existsByCodigo(anyString())).thenReturn(false);
        when(repositorioZona.save(any(Zona.class))).thenAnswer(inv -> inv.getArgument(0));

        ZonaResponseDto result = service.crearZona(request);

        assertEquals(TipoZona.VIP, result.getTipo());
    }

    @Test
    void crearZona_shouldThrowException_whenTipoIsNull() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Sin Tipo")
                .tipo(null)
                .capacidad(10)
                .build();

        assertThrows(ResponseStatusException.class, () -> service.crearZona(request));
    }

    @Test
    void crearZona_shouldThrowException_whenNombreIsBlank() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("   ")
                .tipo(TipoZona.REGULAR)
                .capacidad(10)
                .build();

        assertThrows(ResponseStatusException.class, () -> service.crearZona(request));
    }

    @Test
    void crearZona_shouldThrowException_whenCapacidadIsZero() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Sin Capacidad")
                .tipo(TipoZona.REGULAR)
                .capacidad(0)
                .build();

        assertThrows(ResponseStatusException.class, () -> service.crearZona(request));
    }

    @Test
    void crearZona_shouldThrowException_whenNombreAlreadyExists() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Existente")
                .tipo(TipoZona.REGULAR)
                .capacidad(10)
                .build();

        when(repositorioZona.existsByNombre("Zona Existente")).thenReturn(true);

        assertThrows(ResponseStatusException.class, () -> service.crearZona(request));
    }

    @Test
    void obtenerZonaPorId_shouldReturnZona() {
        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioEspacio.contarOcupadosPorZona(zonaId)).thenReturn(3L);

        ZonaResponseDto result = service.obtenerZonaPorId(zonaId);

        assertNotNull(result);
        assertEquals(zonaId, result.getIdZona());
        assertEquals("Zona Regular Test", result.getNombre());
    }

    @Test
    void obtenerZonaPorId_shouldThrowException_whenNotFound() {
        UUID badId = UUID.randomUUID();
        when(repositorioZona.findById(badId)).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> service.obtenerZonaPorId(badId));
    }

    @Test
    void actualizarZona_shouldUpdateFields() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Actualizada")
                .descripcion("Descripcion actualizada")
                .tipo(TipoZona.VIP)
                .capacidad(25)
                .build();

        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioZona.existsByNombre("Zona Actualizada")).thenReturn(false);
        when(repositorioEspacio.countByZona_Id(zonaId)).thenReturn(10L);
        when(repositorioEspacio.contarOcupadosPorZona(zonaId)).thenReturn(2L);
        when(repositorioZona.save(any(Zona.class))).thenAnswer(inv -> inv.getArgument(0));

        ZonaResponseDto result = service.actualizarZona(zonaId, request);

        assertEquals("Zona Actualizada", result.getNombre());
        assertEquals(TipoZona.VIP, result.getTipo());
        assertEquals(25, result.getCapacidad());
    }

    @Test
    void actualizarZona_shouldThrowException_whenReducingCapacityBelowExisting() {
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Regular Test")
                .tipo(TipoZona.REGULAR)
                .capacidad(5)
                .build();

        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioEspacio.countByZona_Id(zonaId)).thenReturn(10L);

        assertThrows(ResponseStatusException.class, () -> service.actualizarZona(zonaId, request));
    }

    @Test
    void actualizarZona_shouldThrowException_whenZonaIsInactive() {
        zonaRegular.setEstado(0);
        ZonaRequestDto request = ZonaRequestDto.builder()
                .nombre("Zona Regular Test")
                .tipo(TipoZona.REGULAR)
                .capacidad(20)
                .build();

        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));

        assertThrows(ResponseStatusException.class, () -> service.actualizarZona(zonaId, request));
    }

    @Test
    void activarDesactivar_shouldDeactivateActiveZona() {
        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioEspacio.existsEspaciosActivosPorZona(zonaId)).thenReturn(false);
        when(repositorioZona.save(any(Zona.class))).thenAnswer(inv -> inv.getArgument(0));

        service.activarDesactivar(zonaId);

        verify(repositorioZona).save(argThat(z -> z.getEstado() == 0));
    }

    @Test
    void activarDesactivar_shouldActivateInactiveZona() {
        zonaRegular.setEstado(0);
        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioZona.save(any(Zona.class))).thenAnswer(inv -> inv.getArgument(0));

        service.activarDesactivar(zonaId);

        verify(repositorioZona).save(argThat(z -> z.getEstado() == 1));
    }

    @Test
    void activarDesactivar_shouldThrowException_whenZonaHasActiveSpaces() {
        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioEspacio.existsEspaciosActivosPorZona(zonaId)).thenReturn(true);

        assertThrows(ResponseStatusException.class, () -> service.activarDesactivar(zonaId));
    }

    @Test
    void eliminarZona_shouldDeleteZona() {
        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioEspacio.existsEspaciosActivosPorZona(zonaId)).thenReturn(false);

        service.eliminarZona(zonaId);

        verify(repositorioZona).delete(zonaRegular);
    }

    @Test
    void eliminarZona_shouldThrowException_whenZonaHasActiveSpaces() {
        when(repositorioZona.findById(zonaId)).thenReturn(Optional.of(zonaRegular));
        when(repositorioEspacio.existsEspaciosActivosPorZona(zonaId)).thenReturn(true);

        assertThrows(ResponseStatusException.class, () -> service.eliminarZona(zonaId));
    }

    @Test
    void eliminarZona_shouldThrowException_whenZonaNotFound() {
        UUID badId = UUID.randomUUID();
        when(repositorioZona.findById(badId)).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> service.eliminarZona(badId));
    }
}
