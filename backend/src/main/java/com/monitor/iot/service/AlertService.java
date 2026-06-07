package com.monitor.iot.service;

import com.monitor.iot.model.Alert;
import com.monitor.iot.model.Container;
import com.monitor.iot.repository.AlertRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;

@Service
public class AlertService {
    private final AlertRepository alertRepository;

    public AlertService(AlertRepository alertRepository) {
        this.alertRepository = alertRepository;
    }

    public List<Alert> getAlertsForUser(String userId) {
        return alertRepository.findByUserId(userId);
    }

    public Alert resolveAlert(Long alertId, String userId) {
        Objects.requireNonNull(alertId, "Alert ID cannot be null");
        Alert alert = alertRepository.findById(alertId)
                .orElseThrow(() -> new RuntimeException("Alert not found"));

        // Ownership validation: verify current user owns the container that generated
        // this alert
        Container container = alert.getContainer();
        if (!container.getUserId().equals(userId)) {
            throw new RuntimeException("Unauthorized to modify this alert");
        }

        alert.setResolved(true);
        return alertRepository.save(Objects.requireNonNull(alert));
    }
}
