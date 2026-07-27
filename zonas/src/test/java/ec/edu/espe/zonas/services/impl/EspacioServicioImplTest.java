package ec.edu.espe.zonas.services.impl;

import ec.edu.espe.zonas.dtos.EspacioRequestDto;
import ec.edu.espe.zonas.dtos.EspacioResponseDto;
import ec.edu.espe.zonas.entidades.*;
import ec.edu.espe.zonas.repositorios.EspacioRepositorio;
import ec.edu.espe.zonas.repositorios.ZonaRepositorio;
import ec.edu.espe.zonas.utils.UtilsMappers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EspacioServicioImplTest {

    @Mock
    private UtilsMappers mappers;

    @Mock
    private EspacioRepositorio repositorioEspacio;

    @Mock
    private ZonaRepositorio zonaRepositorio;

    @Mock
    private JdbcTemplate jdbcTemplate;

    private EspacioServicioImpl service;

    private UUID zonaId;
    private UUID espacioId;
    private Zona zonaActiva;
    private Espacio espacioDisponible;
    private Espacio espacioOcupado;

    @BeforeEach
    void setUp() {
        service = new EspacioServicioImpl(mappers, repositorioEspacio, zonaRepositorio, jdbcTemplate);

        zonaId = UUID.randomUUID();
        espacioId = UUID.randomUUID();

        zonaActiva = new Zona();
        zonaActiva.setId(zonaId);
        zonaActiva.setNombre("Zona Test");
        zonaActiva.setCodigo("ZON-REG-01");
        zonaActiva.setTipo(TipoZona.REGULAR);
        zonaActiva.setCapacidad(20);
        zonaActiva.setEstado(1);
        zonaActiva.setFechaCreacion(LocalDateTime.now());

        espacioDisponible = new Espacio();
        espacioDisponible.setId(espacioId);
        espacioDisponible.setCodigo("ESP-001");
        espacioDisponible.setTipo(TipoEspacio.AUTO);
        espacioDisponible.setEstado(EstadoEspacio.DISPONIBLE);
        espacioDisponible.setActivo(true);
        espacioDisponible.setZona(zonaActiva);
        espacioDisponible.setFechaCreacion(LocalDateTime.now());

        espacioOcupado = new Espacio();
        espacioOcupado.setId(UUID.randomUUID());
        espacioOcupado.setCodigo("ESP-002");
        espacioOcupado.setTipo(TipoEspacio.AUTO);
        espacioOcupado.setEstado(EstadoEspacio.OCUPADO);
        espacioOcupado.setActivo(true);
        espacioOcupado.setZona(zonaActiva);
        espacioOcupado.setFechaCreacion(LocalDateTime.now());
    }

    @Test
    void obtenerEspacios_shouldReturnAllSpaces() {
        when(repositorioEspacio.findAll()).thenReturn(List.of(espacioDisponible, espacioOcupado));
        when(mappers.toResponseDto(espacioDisponible)).thenReturn(new EspacioResponseDto());
        when(mappers.toResponseDto(espacioOcupado)).thenReturn(new EspacioResponseDto());

        List<EspacioResponseDto> result = service.obtenerEspacios();

        assertEquals(2, result.size());
    }

    @Test
    void crearEspacio_shouldCreateSpace() {
        EspacioRequestDto dto = new EspacioRequestDto();
        dto.setIdZona(zonaId);
        dto.setTipo(TipoEspacio.MOTO);
        dto.setCodigo(null);

        when(zonaRepositorio.findById(zonaId)).thenReturn(Optional.of(zonaActiva));
        when(repositorioEspacio.countByZona_Id(zonaId)).thenReturn(5L);
        when(mappers.toEntity(dto)).thenReturn(espacioDisponible);
        when(repositorioEspacio.save(any(Espacio.class))).thenAnswer(inv -> inv.getArgument(0));
        when(mappers.toResponseDto(any(Espacio.class))).thenReturn(new EspacioResponseDto());

        EspacioResponseDto result = service.crearEspacio(dto);

        assertNotNull(result);
        verify(repositorioEspacio).save(argThat(e -> e.getEstado() == EstadoEspacio.DISPONIBLE));
    }

    @Test
    void crearEspacio_shouldThrowException_whenZonaNotFound() {
        EspacioRequestDto dto = new EspacioRequestDto();
        dto.setIdZona(UUID.randomUUID());
        dto.setTipo(TipoEspacio.AUTO);

        when(zonaRepositorio.findById(dto.getIdZona())).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> service.crearEspacio(dto));
    }

    @Test
    void crearEspacio_shouldThrowException_whenZonaIsInactive() {
        zonaActiva.setEstado(0);
        EspacioRequestDto dto = new EspacioRequestDto();
        dto.setIdZona(zonaId);
        dto.setTipo(TipoEspacio.AUTO);

        when(zonaRepositorio.findById(zonaId)).thenReturn(Optional.of(zonaActiva));

        assertThrows(ResponseStatusException.class, () -> service.crearEspacio(dto));
    }

    @Test
    void crearEspacio_shouldThrowException_whenZonaIsFull() {
        EspacioRequestDto dto = new EspacioRequestDto();
        dto.setIdZona(zonaId);
        dto.setTipo(TipoEspacio.AUTO);

        when(zonaRepositorio.findById(zonaId)).thenReturn(Optional.of(zonaActiva));
        when(repositorioEspacio.countByZona_Id(zonaId)).thenReturn(20L);

        assertThrows(ResponseStatusException.class, () -> service.crearEspacio(dto));
    }

    @Test
    void crearEspacio_shouldThrowException_whenCodigoAlreadyExists() {
        EspacioRequestDto dto = new EspacioRequestDto();
        dto.setIdZona(zonaId);
        dto.setTipo(TipoEspacio.AUTO);
        dto.setCodigo("ESP-EXISTENTE");

        when(zonaRepositorio.findById(zonaId)).thenReturn(Optional.of(zonaActiva));
        when(repositorioEspacio.existsByCodigo("ESP-EXISTENTE")).thenReturn(true);

        assertThrows(ResponseStatusException.class, () -> service.crearEspacio(dto));
    }

    @Test
    void obtenerEspacioPorId_shouldReturnSpace() {
        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));
        when(mappers.toResponseDto(espacioDisponible)).thenReturn(new EspacioResponseDto());

        EspacioResponseDto result = service.obtenerEspacioPorId(espacioId);

        assertNotNull(result);
    }

    @Test
    void obtenerEspacioPorId_shouldThrowException_whenNotFound() {
        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> service.obtenerEspacioPorId(espacioId));
    }

    @Test
    void cambiarEstado_shouldChangeToDisponible() {
        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));
        when(repositorioEspacio.save(any(Espacio.class))).thenAnswer(inv -> inv.getArgument(0));
        when(mappers.toResponseDto(any(Espacio.class))).thenReturn(new EspacioResponseDto());

        EspacioResponseDto result = service.cambiarEstado(espacioId, EstadoEspacio.DISPONIBLE);

        assertNotNull(result);
    }

    @Test
    void cambiarEstado_shouldThrowException_whenChangingOcupadoToInactivo() {
        when(repositorioEspacio.findById(espacioOcupado.getId())).thenReturn(Optional.of(espacioOcupado));

        assertThrows(ResponseStatusException.class,
                () -> service.cambiarEstado(espacioOcupado.getId(), EstadoEspacio.INACTIVO));
    }

    @Test
    void cambiarEstado_shouldThrowException_whenSettingDisponibleOnInactiveZona() {
        zonaActiva.setEstado(0);
        espacioDisponible.setZona(zonaActiva);

        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));

        assertThrows(ResponseStatusException.class,
                () -> service.cambiarEstado(espacioId, EstadoEspacio.DISPONIBLE));
    }

    @Test
    void eliminarEspacio_shouldSoftDelete() {
        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), anyString()))
                .thenReturn(0);
        when(repositorioEspacio.save(any(Espacio.class))).thenAnswer(inv -> inv.getArgument(0));

        service.eliminarEspacio(espacioId);

        verify(repositorioEspacio).save(argThat(e -> !e.isActivo() && e.getEstado() == EstadoEspacio.INACTIVO));
    }

    @Test
    void eliminarEspacio_shouldThrowException_whenOcupado() {
        when(repositorioEspacio.findById(espacioOcupado.getId())).thenReturn(Optional.of(espacioOcupado));

        assertThrows(ResponseStatusException.class,
                () -> service.eliminarEspacio(espacioOcupado.getId()));
    }

    @Test
    void eliminarEspacio_shouldThrowException_whenHasActiveTicket() {
        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));
        when(jdbcTemplate.queryForObject(anyString(), eq(Integer.class), anyString()))
                .thenReturn(3);

        assertThrows(ResponseStatusException.class,
                () -> service.eliminarEspacio(espacioId));
    }

    @Test
    void obtenerEspaciosPorEstado_shouldFilterByEstado() {
        when(repositorioEspacio.findByEstado(EstadoEspacio.DISPONIBLE))
                .thenReturn(List.of(espacioDisponible));
        when(mappers.toResponseDto(espacioDisponible)).thenReturn(new EspacioResponseDto());

        List<EspacioResponseDto> result = service.obtenerEspaciosPorEstado(EstadoEspacio.DISPONIBLE);

        assertEquals(1, result.size());
    }

    @Test
    void actualizarEspacio_shouldUpdateDescripcionAndTipo() {
        EspacioRequestDto dto = new EspacioRequestDto();
        dto.setDescripcion("Nueva descripcion");
        dto.setTipo(TipoEspacio.MOTO);

        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));
        when(repositorioEspacio.save(any(Espacio.class))).thenAnswer(inv -> inv.getArgument(0));
        when(mappers.toResponseDto(any(Espacio.class))).thenReturn(new EspacioResponseDto());

        EspacioResponseDto result = service.actualizarEspacio(espacioId, dto);

        assertNotNull(result);
        verify(repositorioEspacio).save(argThat(e -> e.getTipo() == TipoEspacio.MOTO));
    }

    @Test
    void actualizarEspacio_shouldThrowException_whenZonaIsInactive() {
        zonaActiva.setEstado(0);
        espacioDisponible.setZona(zonaActiva);
        EspacioRequestDto dto = new EspacioRequestDto();

        when(repositorioEspacio.findById(espacioId)).thenReturn(Optional.of(espacioDisponible));

        assertThrows(ResponseStatusException.class,
                () -> service.actualizarEspacio(espacioId, dto));
    }
}
