-- ============================================================
-- Dish-Dash — Enterprise MySQL Routines
-- Stored Procedures + Cursor implementation
-- (Fallback for production MySQL deployments)
-- ============================================================

DELIMITER $$

-- ============================================================
-- STORED PROCEDURE: CompleteOrder
-- Marks an order as completed and frees the table.
-- Wraps the entire multi-step flow in one atomic transaction.
-- ============================================================
CREATE PROCEDURE CompleteOrder(IN p_order_id INT)
BEGIN
  DECLARE v_order_exists INT DEFAULT 0;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

    SELECT COUNT(*) INTO v_order_exists
    FROM orders
    WHERE id = p_order_id AND status = 'pending';

    IF v_order_exists = 0 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Order not found or already completed.';
    END IF;

    UPDATE orders
      SET status = 'completed'
    WHERE id = p_order_id;

  COMMIT;
END$$


-- ============================================================
-- STORED PROCEDURE: GenerateDailyReport
-- Uses a CURSOR to iterate row-by-row through today's
-- completed orders and compute the daily revenue total.
-- ============================================================
CREATE PROCEDURE GenerateDailyReport()
BEGIN
  DECLARE v_order_id      INT;
  DECLARE v_table_num     INT;
  DECLARE v_total         DECIMAL(10,2);
  DECLARE v_created_at    DATETIME;
  DECLARE v_daily_revenue DECIMAL(10,2) DEFAULT 0.00;
  DECLARE v_order_count   INT           DEFAULT 0;
  DECLARE done INT DEFAULT FALSE;

  DECLARE daily_cursor CURSOR FOR
    SELECT id, table_number, total_amount, created_at
    FROM   orders
    WHERE  status = 'completed'
      AND  DATE(created_at) = CURDATE()
    ORDER  BY created_at ASC;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = TRUE;

  OPEN daily_cursor;

  read_loop: LOOP
    FETCH daily_cursor INTO v_order_id, v_table_num, v_total, v_created_at;
    IF done THEN LEAVE read_loop; END IF;
    SET v_daily_revenue = v_daily_revenue + v_total;
    SET v_order_count   = v_order_count   + 1;
  END LOOP;

  CLOSE daily_cursor;

  SELECT
    CURDATE()       AS report_date,
    v_order_count   AS total_orders,
    v_daily_revenue AS total_revenue;

END$$

DELIMITER ;
