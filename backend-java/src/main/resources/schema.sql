-- RAIL SAATHI MySQL Relational Schema (Section 12)
CREATE DATABASE IF NOT EXISTS railsaathi;
USE railsaathi;

CREATE TABLE passenger (
    passenger_id VARCHAR(32) PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(24) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('PASSENGER', 'ADMIN') NOT NULL DEFAULT 'PASSENGER',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_passenger_email (email)
);

CREATE TABLE train (
    train_id VARCHAR(32) PRIMARY KEY,
    train_number VARCHAR(16) NOT NULL UNIQUE,
    train_name VARCHAR(120) NOT NULL,
    source_station VARCHAR(100) NOT NULL,
    destination_station VARCHAR(100) NOT NULL,
    INDEX idx_train_number (train_number)
);

CREATE TABLE journey (
    journey_id VARCHAR(36) PRIMARY KEY,
    passenger_id VARCHAR(32) NOT NULL,
    train_id VARCHAR(32) NOT NULL,
    journey_date VARCHAR(16) NOT NULL,
    boarding_station VARCHAR(100) NOT NULL,
    destination_station VARCHAR(100) NOT NULL,
    pnr_reference VARCHAR(40) NOT NULL,
    verification_status ENUM('VERIFIED', 'UNVERIFIED', 'EXPIRED', 'CANCELLED', 'COMPLETED') NOT NULL DEFAULT 'UNVERIFIED',
    CONSTRAINT fk_journey_passenger FOREIGN KEY (passenger_id) REFERENCES passenger(passenger_id),
    CONSTRAINT fk_journey_train FOREIGN KEY (train_id) REFERENCES train(train_id),
    INDEX idx_journey_passenger_train (passenger_id, train_id, journey_date)
);

CREATE TABLE seat (
    seat_id VARCHAR(36) PRIMARY KEY,
    journey_id VARCHAR(36) NOT NULL UNIQUE,
    coach_number VARCHAR(12) NOT NULL,
    berth_number INT NOT NULL,
    berth_type ENUM('Lower', 'Middle', 'Upper', 'Side Lower', 'Side Upper') NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT fk_seat_journey FOREIGN KEY (journey_id) REFERENCES journey(journey_id),
    INDEX idx_seat_coach_berth (coach_number, berth_number)
);

CREATE TABLE seat_exchange_request (
    request_id VARCHAR(36) PRIMARY KEY,
    journey_id VARCHAR(36) NOT NULL,
    requester_id VARCHAR(32) NOT NULL,
    target_passenger_id VARCHAR(32) NULL,
    requested_berth VARCHAR(32) NOT NULL,
    current_berth VARCHAR(32) NOT NULL,
    consent_status ENUM('NONE', 'REQUESTER_ONLY', 'MUTUAL_APPROVED', 'DECLINED') NOT NULL DEFAULT 'NONE',
    request_status ENUM('PENDING', 'MATCHED_AWAITING_CONSENT', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'COMPLETED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT fk_req_journey FOREIGN KEY (journey_id) REFERENCES journey(journey_id),
    CONSTRAINT fk_req_requester FOREIGN KEY (requester_id) REFERENCES passenger(passenger_id),
    CONSTRAINT fk_req_target FOREIGN KEY (target_passenger_id) REFERENCES passenger(passenger_id),
    INDEX idx_req_status (request_status, requester_id)
);

CREATE TABLE exchange_transaction (
    transaction_id VARCHAR(36) PRIMARY KEY,
    request_id VARCHAR(36) NOT NULL UNIQUE,
    passenger_a VARCHAR(32) NOT NULL,
    passenger_b VARCHAR(32) NOT NULL,
    approval_timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    transaction_status ENUM('COMMITTED', 'ROLLED_BACK') NOT NULL,
    CONSTRAINT fk_tx_request FOREIGN KEY (request_id) REFERENCES seat_exchange_request(request_id),
    CONSTRAINT fk_tx_pax_a FOREIGN KEY (passenger_a) REFERENCES passenger(passenger_id),
    CONSTRAINT fk_tx_pax_b FOREIGN KEY (passenger_b) REFERENCES passenger(passenger_id)
);

CREATE TABLE food_order (
    order_id VARCHAR(36) PRIMARY KEY,
    journey_id VARCHAR(36) NOT NULL,
    vendor_id VARCHAR(36) NOT NULL,
    items JSON NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    payment_status ENUM('SANDBOX_PAID', 'PENDING') NOT NULL,
    order_status ENUM('Order Placed', 'Restaurant Accepted', 'Preparing', 'Ready for Delivery', 'Delivered') NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_food_journey FOREIGN KEY (journey_id) REFERENCES journey(journey_id)
);

CREATE TABLE notification (
    notification_id VARCHAR(36) PRIMARY KEY,
    passenger_id VARCHAR(32) NOT NULL,
    journey_id VARCHAR(36) NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_status BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_notif_passenger FOREIGN KEY (passenger_id) REFERENCES passenger(passenger_id),
    INDEX idx_notif_passenger_read (passenger_id, read_status)
);

CREATE TABLE trusted_contact (
    contact_id VARCHAR(36) PRIMARY KEY,
    passenger_id VARCHAR(32) NOT NULL,
    contact_name VARCHAR(120) NOT NULL,
    contact_details VARCHAR(160) NOT NULL,
    sharing_permission BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_contact_passenger FOREIGN KEY (passenger_id) REFERENCES passenger(passenger_id)
);

CREATE TABLE journey_share (
    share_id VARCHAR(36) PRIMARY KEY,
    journey_id VARCHAR(36) NOT NULL,
    passenger_id VARCHAR(32) NOT NULL,
    contact_id VARCHAR(36) NOT NULL,
    permission_status ENUM('ACTIVE', 'REVOKED', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
    expiry_time TIMESTAMP NOT NULL,
    CONSTRAINT fk_share_journey FOREIGN KEY (journey_id) REFERENCES journey(journey_id),
    CONSTRAINT fk_share_passenger FOREIGN KEY (passenger_id) REFERENCES passenger(passenger_id),
    CONSTRAINT fk_share_contact FOREIGN KEY (contact_id) REFERENCES trusted_contact(contact_id)
);
