package com.cituccs.sims.controller;

import com.cituccs.sims.service.CourtClosureService;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import java.util.List;

@RestController
@RequestMapping("/api/admin/court-closures")
public class AdminCourtClosureController {
    private final CourtClosureService service;

    public AdminCourtClosureController(CourtClosureService service) {
        this.service = service;
    }

    @GetMapping
    public List<CourtClosureService.View> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CourtClosureService.View create(@RequestBody CourtClosureService.Input input) {
        return service.save(null, input);
    }

    @PutMapping("/{id}")
    public CourtClosureService.View update(
            @PathVariable Long id, @RequestBody CourtClosureService.Input input) {
        return service.save(id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
